#!/usr/bin/env bash
# Context Bar of Hope installer for macOS and Linux.
#
# Adds a /handoff command to every AI tool it finds on this computer, and the
# full context bar to Claude Code. Run it from a clone of the repository, or
# straight from GitHub:
#
#   curl -fsSL https://raw.githubusercontent.com/bennettaturner-dev/context-bar-of-hope/main/install.sh | bash
#
# Options:
#   --cursor-app   also build the floating bar for Cursor's own chat (macOS, needs Xcode tools)
#   --no-claude    skip installing the Claude Code plugin
#   --force        replace existing handoff commands (the old one is kept as .bak)
set -euo pipefail

REPO="bennettaturner-dev/context-bar-of-hope"
RAW="https://raw.githubusercontent.com/$REPO/main"
CURSOR_APP=0
CLAUDE=1
FORCE=0
for arg in "$@"; do
  case "$arg" in
    --cursor-app) CURSOR_APP=1 ;;
    --no-claude) CLAUDE=0 ;;
    --force) FORCE=1 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

HERE="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || pwd)"
if [ -f "$HERE/handoff/handoff-prompt.md" ]; then
  PROMPT="$(cat "$HERE/handoff/handoff-prompt.md")"
else
  PROMPT="$(curl -fsSL "$RAW/handoff/handoff-prompt.md")"
fi
DESC="Write a handoff of this chat and copy it, ready to paste into a fresh chat"
installed=()
skipped=()

# write_file <tool name> <path> <content>
write_file() {
  local tool="$1" path="$2" content="$3"
  mkdir -p "$(dirname "$path")"
  if [ -f "$path" ]; then
    if [ "$(cat "$path")" = "$content" ]; then installed+=("$tool (already up to date)"); return; fi
    if [ "$FORCE" -ne 1 ]; then skipped+=("$tool: $path already exists (rerun with --force to replace it)"); return; fi
    cp "$path" "$path.bak"
  fi
  printf '%s\n' "$content" > "$path"
  installed+=("$tool: $path")
}

# Cursor (its own Agent chat): a custom command.
if [ -d "$HOME/.cursor" ] || command -v cursor >/dev/null 2>&1; then
  write_file "Cursor" "$HOME/.cursor/commands/handoff.md" "# Handoff to a new chat

$PROMPT"
fi

# Codex CLI: a skill.
if [ -d "$HOME/.codex" ] || command -v codex >/dev/null 2>&1; then
  write_file "Codex" "$HOME/.codex/skills/handoff/SKILL.md" "---
name: handoff
description: $DESC. Use when the user says handoff, hand off, or wants to continue in a new chat.
---

$PROMPT"
fi

# Gemini CLI: a TOML custom command.
if [ -d "$HOME/.gemini" ] || command -v gemini >/dev/null 2>&1; then
  write_file "Gemini CLI" "$HOME/.gemini/commands/handoff.toml" "description = \"$DESC\"
prompt = '''
$PROMPT
'''"
fi

# Windsurf: a global workflow.
if [ -d "$HOME/.codeium/windsurf" ] || command -v windsurf >/dev/null 2>&1; then
  write_file "Windsurf" "$HOME/.codeium/windsurf/global_workflows/handoff.md" "---
description: $DESC
---

$PROMPT"
fi

# GitHub Copilot in VS Code: a user prompt file.
case "$(uname -s)" in
  Darwin) VSCODE_USER="$HOME/Library/Application Support/Code/User" ;;
  *) VSCODE_USER="${XDG_CONFIG_HOME:-$HOME/.config}/Code/User" ;;
esac
if [ -d "$VSCODE_USER" ]; then
  write_file "Copilot (VS Code)" "$VSCODE_USER/prompts/handoff.prompt.md" "---
description: $DESC
mode: agent
---

$PROMPT"
fi

# Claude Code: the full bar and one-click handoff.
if [ "$CLAUDE" -eq 1 ] && command -v claude >/dev/null 2>&1; then
  if claude plugin marketplace add "$REPO" >/dev/null 2>&1 || claude plugin marketplace update context-bar-of-hope >/dev/null 2>&1; then
    if claude plugin install context-bar-of-hope@context-bar-of-hope >/dev/null 2>&1; then
      installed+=("Claude Code: context bar plugin (restart Claude Code to see it)")
    else
      skipped+=("Claude Code: plugin install failed; run: claude plugin install context-bar-of-hope@context-bar-of-hope")
    fi
  else
    skipped+=("Claude Code: couldn't add the marketplace $REPO")
  fi
fi

# Cursor's own chat on macOS: the floating bar app.
if [ "$CURSOR_APP" -eq 1 ]; then
  if [ "$(uname -s)" != "Darwin" ]; then
    skipped+=("Cursor bar app: macOS only")
  elif ! command -v swiftc >/dev/null 2>&1; then
    skipped+=("Cursor bar app: needs Xcode command line tools (xcode-select --install)")
  else
    SRC="$HERE/cursor"
    if [ ! -f "$SRC/ContextBar.swift" ]; then
      SRC="$(mktemp -d)"
      for f in ContextBar.swift handoff.py build.sh; do curl -fsSL "$RAW/cursor/$f" -o "$SRC/$f"; done
      chmod +x "$SRC/build.sh"
    fi
    "$SRC/build.sh" >/dev/null && installed+=("Cursor bar app: ~/Applications/Context Bar of Hope.app")
  fi
fi

echo "Context Bar of Hope"
if [ ${#installed[@]} -gt 0 ]; then
  echo "Installed:"; printf '  - %s\n' "${installed[@]}"
else
  echo "No supported AI tools found on this computer."
fi
if [ ${#skipped[@]} -gt 0 ]; then
  echo "Skipped:"; printf '  - %s\n' "${skipped[@]}"
fi
echo "In any of these tools, type /handoff (in Codex: \$handoff) when a chat gets long."
