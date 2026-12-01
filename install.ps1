# Context Bar of Hope installer for Windows.
#
# Adds a /handoff command to every AI tool it finds on this computer, and the
# full context bar to Claude Code. Run it from a clone of the repository, or:
#
#   irm https://raw.githubusercontent.com/bennettaturner-dev/context-bar-of-hope/main/install.ps1 | iex
#
# Set $env:CBOH_FORCE = "1" first to replace existing handoff commands (the old one is kept as .bak).

$ErrorActionPreference = 'Stop'
$Repo = 'bennettaturner-dev/context-bar-of-hope'
$Raw = "https://raw.githubusercontent.com/$Repo/main"
$Force = $env:CBOH_FORCE -eq '1'

$local = if ($PSScriptRoot) { Join-Path $PSScriptRoot 'handoff/handoff-prompt.md' } else { $null }
if ($local -and (Test-Path $local)) { $Prompt = Get-Content -Raw $local }
else { $Prompt = (Invoke-WebRequest -UseBasicParsing "$Raw/handoff/handoff-prompt.md").Content }
$Prompt = $Prompt.TrimEnd()
$Desc = 'Write a handoff of this chat and copy it, ready to paste into a fresh chat'
$Installed = @()
$Skipped = @()

function Write-Handoff($Tool, $Path, $Content) {
  New-Item -ItemType Directory -Force -Path (Split-Path $Path) | Out-Null
  if (Test-Path $Path) {
    if ((Get-Content -Raw $Path).TrimEnd() -eq $Content.TrimEnd()) { $script:Installed += "$Tool (already up to date)"; return }
    if (-not $Force) { $script:Skipped += "${Tool}: $Path already exists (set CBOH_FORCE=1 to replace it)"; return }
    Copy-Item $Path "$Path.bak" -Force
  }
  Set-Content -Path $Path -Value $Content -Encoding UTF8
  $script:Installed += "${Tool}: $Path"
}

function Has($Cmd) { [bool](Get-Command $Cmd -ErrorAction SilentlyContinue) }

if ((Test-Path "$HOME/.cursor") -or (Has 'cursor')) {
  Write-Handoff 'Cursor' "$HOME/.cursor/commands/handoff.md" "# Handoff to a new chat`n`n$Prompt"
}
if ((Test-Path "$HOME/.codex") -or (Has 'codex')) {
  Write-Handoff 'Codex' "$HOME/.codex/skills/handoff/SKILL.md" "---`nname: handoff`ndescription: $Desc. Use when the user says handoff, hand off, or wants to continue in a new chat.`n---`n`n$Prompt"
}
if ((Test-Path "$HOME/.gemini") -or (Has 'gemini')) {
  Write-Handoff 'Gemini CLI' "$HOME/.gemini/commands/handoff.toml" "description = `"$Desc`"`nprompt = '''`n$Prompt`n'''"
}
if ((Test-Path "$HOME/.codeium/windsurf") -or (Has 'windsurf')) {
  Write-Handoff 'Windsurf' "$HOME/.codeium/windsurf/global_workflows/handoff.md" "---`ndescription: $Desc`n---`n`n$Prompt"
}
$VsCodeUser = Join-Path $env:APPDATA 'Code/User'
if (Test-Path $VsCodeUser) {
  Write-Handoff 'Copilot (VS Code)' (Join-Path $VsCodeUser 'prompts/handoff.prompt.md') "---`ndescription: $Desc`nmode: agent`n---`n`n$Prompt"
}

if ((Has 'claude') -and $env:CBOH_NO_CLAUDE -ne '1') {
  claude plugin marketplace add $Repo *> $null
  if ($LASTEXITCODE -ne 0) { claude plugin marketplace update context-bar-of-hope *> $null }
  claude plugin install context-bar-of-hope@context-bar-of-hope *> $null
  if ($LASTEXITCODE -eq 0) { $Installed += 'Claude Code: context bar plugin (restart Claude Code to see it)' }
  else { $Skipped += 'Claude Code: plugin install failed; run: claude plugin install context-bar-of-hope@context-bar-of-hope' }
}

Write-Host 'Context Bar of Hope'
if ($Installed.Count) { Write-Host 'Installed:'; $Installed | ForEach-Object { Write-Host "  - $_" } }
else { Write-Host 'No supported AI tools found on this computer.' }
if ($Skipped.Count) { Write-Host 'Skipped:'; $Skipped | ForEach-Object { Write-Host "  - $_" } }
Write-Host 'In any of these tools, type /handoff (in Codex: $handoff) when a chat gets long.'
