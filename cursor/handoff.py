#!/usr/bin/env python3
"""Hand a Cursor chat off to a new one.

Reads the chat from Cursor's local database, has an AI CLI write the handoff
(or update the project's HANDOFF.md when there is one), copies the new
chat's first message to the clipboard and opens a new Cursor chat with it.

Usage: handoff.py <composerId>
Prints one line of JSON: {"ok": true, "file": ..., "opened": ...} or {"ok": false, "error": ...}
"""
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import urllib.parse
from pathlib import Path

DB = Path.home() / "Library/Application Support/Cursor/User/globalStorage/state.vscdb"
HANDOFF_PATHS = ["HANDOFF.md", "handoff.md", "docs/HANDOFF.md", "docs/handoff.md"]
MAX_TRANSCRIPT = 180_000  # characters, newest kept
MAX_DEEPLINK = 7_500  # characters of URL Cursor's deeplink reliably takes

SECTIONS = """Use only the sections that have something real in them, in this order:
- Header: today's date, the project folder (absolute path), and the git branch and latest commit if you know them.
- Goal: what we're doing and why, in two or three sentences.
- Where things stand: what is done, and what is in progress or broken right now.
- Ruled out: approaches we tried or rejected, each with the reason, so the next chat doesn't repeat them. Never drop this when anything was ruled out.
- Decisions: each decision with its reason, one line each.
- Traps: anything that will bite on the first move (a command not to run, a generated file, a flaky test).
- Key files: path:line and what each is for, rather than pasted code.
- Next steps: concrete actions the new chat can start without asking: name the file, the function and the command to run.
- Open questions: anything waiting on me.
Mark anything you are not sure is still true with (unverified). Keep it under about 150 lines; cut narrative first, never Ruled out, Traps or Next steps. A missing section is better than an invented one."""

NOTE_ASK = """I'm about to start a brand-new chat and continue this work there. Below is the transcript of the current chat. Write the handoff note that will be the new chat's first message, so a fresh assistant can pick up with no other context.

""" + SECTIONS + """

Output only the note, no preamble."""

UPDATE_ASK = """I'm about to start a brand-new chat and continue this work there. This project keeps a handoff file at {path}. Here is its current content:

<current-handoff>
{current}
</current-handoff>

Below is the transcript of the current chat. Rewrite the handoff file so it is up to date with everything in the chat. Keep its existing structure, headings and any still-true information; update what changed and drop what is no longer true. A fresh assistant must be able to pick up from it alone. Where the file lacks them, add these:

{sections}

For a file the budget is about 250 lines. Output only the full new file content, no preamble and no code fence."""


def fail(msg):
    print(json.dumps({"ok": False, "error": msg}))
    sys.exit(1)


def load_chat(composer_id):
    con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True, timeout=5)
    row = con.execute(
        "select value from cursorDiskKV where key = ?", (f"composerData:{composer_id}",)
    ).fetchone()
    if not row:
        fail("chat not found")
    data = json.loads(row[0])
    lo, hi = f"bubbleId:{composer_id}:", f"bubbleId:{composer_id};"
    turns = []
    for (value,) in con.execute(
        "select value from cursorDiskKV where key >= ? and key < ?", (lo, hi)
    ):
        try:
            b = json.loads(value)
        except (TypeError, ValueError):
            continue
        text = (b.get("text") or "").strip()
        kind = b.get("type")
        if not text or kind not in (1, 2):
            continue
        turns.append((b.get("createdAt") or "", "User" if kind == 1 else "Assistant", text))
    con.close()
    turns.sort(key=lambda t: t[0])
    transcript = "\n\n".join(f"{who}: {text}" for _, who, text in turns)
    if len(transcript) > MAX_TRANSCRIPT:
        transcript = "[earlier messages cut]\n\n" + transcript[-MAX_TRANSCRIPT:]
    folder = ((data.get("workspaceIdentifier") or {}).get("uri") or {}).get("fsPath")
    return data.get("name") or "chat", folder, transcript


def find_handoff(folder):
    if not folder:
        return None
    for rel in HANDOFF_PATHS:
        p = Path(folder) / rel
        if p.is_file():
            return p
    return None


BIN_DIRS = [str(Path.home() / ".local/bin"), "/opt/homebrew/bin", "/usr/local/bin"]


def find_bin(name):
    for c in [shutil.which(name)] + [f"{d}/{name}" for d in BIN_DIRS]:
        if c and os.path.exists(c):
            return c
    return None


# Whichever AI command-line tool is installed writes the note, first found wins.
# Each entry: the command, and whether the prompt goes on stdin (else as an argument).
WRITERS = [
    ("claude", ["-p", "--tools", "", "--strict-mcp-config", "--no-session-persistence"], True),
    ("cursor-agent", ["-p", "--output-format", "text"], False),
    ("codex", ["exec", "--skip-git-repo-check", "-"], True),
    ("gemini", ["-p", " "], True),
]


def ask_ai(prompt):
    for name, args, on_stdin in WRITERS:
        exe = find_bin(name)
        if not exe:
            continue
        r = subprocess.run(
            [exe, *args] + ([] if on_stdin else [prompt]),
            input=prompt if on_stdin else None,
            capture_output=True,
            text=True,
            timeout=300,
            cwd=str(Path.home()),
        )
        out = r.stdout.strip()
        if r.returncode != 0 or not out:
            fail(f"{name} failed: {(r.stderr or out).strip()[:300]}")
        if out.startswith("```") and out.endswith("```"):
            out = out.split("\n", 1)[1].rsplit("\n", 1)[0] if "\n" in out else out
        return out
    fail("no AI command-line tool found: install Claude Code, Cursor's CLI (cursor-agent), Codex or Gemini CLI")


def main():
    dry = "--dry-run" in sys.argv
    args = [a for a in sys.argv[1:] if a != "--dry-run"]
    if len(args) != 1:
        fail("usage: handoff.py <composerId> [--dry-run]")
    sys.argv = [sys.argv[0], args[0]]
    name, folder, transcript = load_chat(sys.argv[1])
    if not transcript:
        fail("this chat has no messages yet")

    handoff_file = find_handoff(folder)
    if handoff_file:
        ask = UPDATE_ASK.format(path=handoff_file, current=handoff_file.read_text(), sections=SECTIONS)
    else:
        ask = NOTE_ASK
    note = ask_ai(f"{ask}\n\n<transcript>\n{transcript}\n</transcript>")

    if dry:
        print(json.dumps({"ok": True, "dry_run": True, "file": str(handoff_file) if handoff_file else None, "note": note}))
        return
    if handoff_file:
        handoff_file.write_text(note + "\n")
        intro = f"Continuing from a previous chat that got too long. I updated the project's handoff file ({handoff_file}); here it is:"
    else:
        intro = "Continuing from a previous chat that got too long. Handoff note:"
    message = f"{intro}\n\n{note}\n\nRead this, check it against the current state of the project, tell me anything that has changed since it was written, and ask me what to do next."

    subprocess.run(["pbcopy"], input=message, text=True, check=False)

    url = "cursor://anysphere.cursor-deeplink/prompt?text=" + urllib.parse.quote(message, safe="")
    opened = False
    if len(url) <= MAX_DEEPLINK:
        opened = subprocess.run(["open", url], check=False).returncode == 0

    print(json.dumps({"ok": True, "file": str(handoff_file) if handoff_file else None, "opened": opened}))


if __name__ == "__main__":
    try:
        main()
    except subprocess.TimeoutExpired:
        fail("the AI took too long")
    except Exception as e:  # noqa: BLE001
        fail(str(e))
