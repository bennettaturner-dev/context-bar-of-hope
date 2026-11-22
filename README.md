# context-bar

A Claude Code mod that shows how full the chat's context is, right above the prompt, and lets you hand off to a fresh chat in one click.

- **Context bar.** A rounded pill in Claude orange that fills as the context grows. It turns amber at 70% ("getting crowded") and red at 85% ("start fresh soon"), and a toast warns you once when it passes 85%. In the terminal it draws as a thin line bar.
- **New chat from here.** Click it and Claude writes a handoff note covering the goal, key files, what's done, what's in progress and the next steps. The mod then runs `/clear` and submits the note as the new chat's first message.
- **Project handoff files.** If the project has a `HANDOFF.md` (at the root or in `docs/`), the button rewrites that file to bring it up to date, saves it and uses it as the handoff instead of writing a new note.

## Install

In Claude Code:

```
/plugin install context-bar --marketplace bennettaturner-dev/context-bar
```

From a shell:

```bash
claude plugin install context-bar --marketplace bennettaturner-dev/context-bar
```

In the Claude desktop app: **+** → **Plugins** → **Add marketplace** → `bennettaturner-dev/context-bar` → **Add plugin**.

## Cursor and VS Code

The mod works in the Claude Code extension for Cursor and VS Code. Install the extension (in Cursor: Extensions → search "Claude Code" → Install, or `cursor --install-extension anthropic.claude-code`), then install the mod with one of the lines above. The extension reads the same plugins as the CLI.

The editor panel has no band above the prompt, so there the bar and the **New chat from here** button sit in a small **Context** pane instead. The mod tracks Claude Code's chat, not Cursor's own Agent chat.
