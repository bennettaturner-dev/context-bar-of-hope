# Context Bar of Hope

Long AI chats get worse as they fill up: the assistant forgets early decisions, repeats dead ends and slows down. Context Bar of Hope shows how full the chat is, and when it's getting crowded, starts a fresh chat that carries a proper handoff note: the goal, where things stand, what was ruled out and why, and the exact next steps.

It works in Claude Code, Cursor, Codex CLI, Gemini CLI, Windsurf, GitHub Copilot in VS Code, and in the browser on ChatGPT, Claude.ai, Gemini, Grok, DeepSeek, Perplexity, Le Chat and Microsoft Copilot. On each site the bar takes on that company's own look.

![The bar on Claude.ai](docs/claude-bar.png)

![The bar on Gemini, when the chat is nearly full](docs/gemini-bar.png)

## What you get where

| Where | Bar | One-click new chat | How the % is known |
| --- | --- | --- | --- |
| Claude Code (terminal, desktop app, VS Code and Cursor extension) | Yes | Yes, fully automatic | Exact |
| Cursor's own Agent chat (macOS) | Yes, a floating pill on Cursor's window | Yes | Cursor's own number |
| Cursor (any OS), Codex CLI, Gemini CLI, Windsurf, Copilot in VS Code | These show their own context meter | Type `/handoff` (Codex: `$handoff`) | — |
| ChatGPT, Claude.ai, Gemini, Grok, DeepSeek, Perplexity, Le Chat, Copilot (browser extension) | Yes, styled to match each site | Yes | Estimated from the text on the page |

The bar goes amber at 70% ("getting crowded") and red at 85% ("start fresh soon").

## Install

### Everything at once (macOS and Linux)

```bash
curl -fsSL https://raw.githubusercontent.com/bennettaturner-dev/context-bar-of-hope/main/install.sh | bash
```

It adds `/handoff` to every AI tool it finds and installs the Claude Code plugin. Add `--cursor-app` to also build the floating bar for Cursor's own chat (macOS, needs Xcode command line tools). It never overwrites a `/handoff` you already have unless you pass `--force`, and then it keeps the old one as `.bak`.

### Windows

```powershell
irm https://raw.githubusercontent.com/bennettaturner-dev/context-bar-of-hope/main/install.ps1 | iex
```

### Claude Code only

```bash
claude plugin marketplace add bennettaturner-dev/context-bar-of-hope
```

```bash
claude plugin install context-bar-of-hope@context-bar-of-hope
```

Or in Claude Code: `/plugin install context-bar-of-hope --marketplace bennettaturner-dev/context-bar-of-hope`. In the Claude desktop app: **+** → **Plugins** → **Add marketplace** → `bennettaturner-dev/context-bar-of-hope`. Restart Claude Code after installing.

In the terminal the bar sits above the prompt as a thin line. In VS Code and Cursor's Claude Code panel, which has no room above the prompt, it opens a small "Context Bar of Hope" pane.

### Browser extension

1. Download this repository (**Code** → **Download ZIP**) and unzip it.
2. Chrome, Edge, Brave or Arc: open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the `browser` folder.
3. Firefox: open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick `browser/manifest.json`.

These sites don't say how full a chat is, so the extension estimates it from the conversation on the page (about 4 characters per token) against each site's usual context window. Set the window for your plan and model in the extension's **Options**.

### Cursor's own chat (macOS)

```bash
git clone https://github.com/bennettaturner-dev/context-bar-of-hope.git
```

```bash
./context-bar-of-hope/cursor/build.sh
```

A small pill appears in Cursor's title bar showing the current chat's context, in Cursor's own black-and-white style. Drag it anywhere on the window and it stays there; right-click it to move it back or quit. The handoff is written by whichever AI command-line tool you have installed: Claude Code, Cursor's `cursor-agent`, Codex or Gemini CLI.

![The bar for Cursor, dark and light](docs/cursor-bar.png)

## What the handoff does

- **Claude Code:** the button asks Claude for the handoff, puts it on your clipboard as a backup, runs `/clear`, and sends it as the new chat's first message.
- **Browser:** the button asks the chat for the handoff, opens a new chat on the same site and puts the note in the message box for you to check and send. It's also copied to your clipboard.
- **`/handoff` command:** the assistant checks the real state of the project (git, tests) before writing, then copies the message for you to paste into a new chat.

If the project has a `HANDOFF.md` (at the root or in `docs/`), it is brought up to date instead of writing a separate note, and the previous version is kept next to it as `HANDOFF.md.prev`.

The note is built from what works best in handoff guides and skills people have published:

- **Ruled out.** Approaches that were tried or rejected, with the reason. Summaries usually lose these, and a fresh chat then repeats them, so this section is never trimmed.
- **Next steps you can start cold.** A named file, function and command, not "continue the refactor".
- **Verified or not.** Facts checked just now are stated plainly. Anything remembered from earlier is marked *(unverified)*.
- **Decisions with their reasons**, and **traps** that will bite on the first move.
- **A length budget.** Under about 150 lines for a note and 250 for a file. Narrative goes first when cutting.
- **The new chat checks it.** The new chat compares the note to the project as it is now and says what changed.

## How it's built

| Folder | What it is |
| --- | --- |
| `hooks/`, `types/`, `.claude-plugin/` | The Claude Code plugin |
| `handoff/handoff-prompt.md` | The one `/handoff` prompt every tool's command is made from |
| `install.sh`, `install.ps1` | Installers that turn that prompt into each tool's command format |
| `browser/` | The browser extension; `sites.js` holds each site's look and context window |
| `cursor/` | The macOS bar for Cursor's own chat (Swift) and its handoff script |

To add a chat site, add an entry to `browser/sites.js` and its address to `browser/manifest.json`. The extension finds the message box and send button on its own.

## License

MIT
