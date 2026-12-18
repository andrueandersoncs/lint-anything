# Command locations during Codex history import

**December 18 update.** The current exercise excludes a quoted instruction containing an email address. Addresses in ordinary human text now pass through. See the [current evidence checks](authoring-tree/recursive/novelty.md#evidence-boundaries).

December 17, 2026 · AC 1.3 and 5.1–5.2 · package 0.12.0 · Bun 1.4.4

The [packaged exercise](history-worktrees.ts) checks the evidence sent for recognition when a Codex command runs in a different worktree. Each scenario starts a separate process with a synthetic export and a loopback decision service. The temporary directories contain ordinary Git registration files written by the fixture. No Git worktree was created and no historical session was read.

**All 36 scenarios matched their expected outcomes.** Ten accepted imports each sent two human fields. The fixture inspected all 20 requests, helper output and errors. None contained the temporary root, raw arguments, command output, email address or original session and call identifiers. The scripted service proposed zero lessons.

| Input | Cases | Observed |
| --- | ---: | --- |
| Command in the session checkout | 2 | With context consent, the second field included the earlier prompt, reduced command, linked successful result and visible reply. One case had explicit turn IDs and the other omitted them. |
| Explicitly approved command worktree | 6 | Both human fields survived and the second had empty prior context. Cases covered main to linked, linked to main, sibling worktrees, human-only consent, and two cases where only one end of the command pair used the approved worktree. |
| Wrong turn in the same checkout | 2 | Both human fields survived. The second had empty prior context when the command completion named a different turn despite a matching call ID and when the final answer named another turn. |
| Invalid origin in an export | 20 | Each entire export was unavailable. Even a valid prompt before or after the foreign event produced zero requests. |
| Invalid registration in the consent list | 6 | Each helper exited with status 1 before sending any requests, even when the export used only the session checkout. |

Three malformed exports begin with a foreign turn context, command request or command result before the session header. The other unavailable cases cover the strict default, a registered but unlisted worktree, a changed session or turn root, a user event from a different checkout, a fork, a subagent, a file change, a non-command tool, two JSON `apply_patch` calls, an unrelated command request or result, an alias for a listed path, an unrelated command exactly at the cutoff, and two other hosts. Each invalid consent list combines a valid worktree with one bad entry. These cover a different Git directory, a symlinked checkout, a wrong back pointer, a wrong common directory and symlinks in either registration pointer.

The optional `commandWorktrees` list covers only Codex `exec_command` requests and `CommandExecution` results. The originating checkout still determines where an export belongs. An approved command from another checkout clears the preceding exchange so a later correction cannot be attributed to the wrong operation. These measurements cover extraction and consent. Separate [history checks](history-context.md) cover later stages of learning.

Run from the repository root with dependencies installed.

```sh
bunx tsc --noEmit
bun run build
bun --no-env-file evals/session/history-worktrees.ts
```
