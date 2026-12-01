I'm about to start a brand-new chat and continue this work there. Prepare the handoff.

1. **Check the facts first.** If you can run commands here, look at the real state before writing: `git status`, `git log --oneline -5` and the branch, and re-run the project's tests or build if this chat touched code. Write "tests pass" only from output you saw just now. Anything you only remember from earlier in the chat, mark `(unverified)`.

2. **Find the project's handoff file**, in this order: `HANDOFF.md`, `handoff.md`, `docs/HANDOFF.md`, `docs/handoff.md` (relative to the project root).

   **If one exists:** copy it to the same path with `.prev` added (for example `HANDOFF.md.prev`) so the old version survives, then rewrite it to be up to date with this chat. Keep its structure, headings and anything still true; update what changed; drop what is no longer true. Save it.

   **If none exists:** write the note below as text. Don't create a file.

3. **What the note holds**, in this order. Use only the sections that have something real in them:
   - **Header:** today's date, the project folder (absolute path), and the git branch and latest commit if there is one.
   - **Goal:** what we're doing and why, in two or three sentences.
   - **Where things stand:** what is done, and what is in progress or broken right now.
   - **Ruled out:** approaches we tried or rejected, each with the reason, so the next chat doesn't repeat them. Never drop this section when anything was ruled out.
   - **Decisions:** each decision with its reason, one line each.
   - **Traps:** anything that will bite on the first move (a command not to run, a file that's generated, a flaky test).
   - **Key files:** `path:line` and what each is for, rather than pasting code.
   - **Next steps:** concrete actions the new chat can start without asking: name the file, the function and the command to run. "Continue the refactor" is not a next step.
   - **Open questions:** anything waiting on me.

   Keep the note under about 150 lines (a handoff file under about 250). When cutting, cut narrative first; never cut Ruled out, Traps or Next steps. Don't pad: a missing section is better than an invented one.

4. **Build the first message for the new chat:**

   ```
   Continuing from a previous chat that got too long. Handoff note:

   <the full updated handoff file, or the note>

   Read this, check it against the current state of the project, tell me anything that has changed since it was written, and ask me what to do next.
   ```

5. **Put that message on the clipboard** by running the clipboard command for this computer, with the text on stdin through a quoted heredoc so nothing in it is expanded:
   - macOS: `pbcopy`
   - Windows: `Set-Clipboard` in PowerShell, or `clip`
   - Linux: `wl-copy`, or `xclip -selection clipboard`

   If you can't run commands here, or the copy fails, show the whole message in one fenced code block instead so I can copy it.

6. **Reply with one short line:** which file you updated (with its absolute path) or that you wrote a note, and "Copied. Open a new chat and paste it." Don't repeat the note when it was copied.
