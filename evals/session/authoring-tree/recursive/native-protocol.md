# Two prompts in one Claude Code session

Freeze six [conversations](native-fixture.ts) and two arms before live execution. Reuse the first [fee fixture](../full/native-fixture.ts) for continuity. These are related workflow probes. They do not support a statistical comparison. Shuffle conversations with seed 1847, alternate the first arm and keep all first outcomes, including denials. Use one fresh checkout and one continuous Claude Code process per arm and task. Submit the second prompt only after the first result. Set claude-sonnet-5-5, ten turns, $0.45 host budget and a 120-second process timeout. Disable memory, session persistence, user settings and external tools.

- **Skill** exposes the setup-linked skill via the restricted client’s plugin loader. Require the complete body in the native stream before a command for all lint-anything tasks. Record repeat loads. No product hooks run.
- **Automatic** retains packaged executables, removes the skill, references, examples and package rules and installs the experimental graph. Require zero skill availability. Use setup’s prompt, proposal, success and failure handlers with an isolated hook home. Omit Stop to avoid unrelated project scans. Route only checked synthetic evidence and rule comparisons to Gemini Decision 2 via the score recorder. Return zero for learning decisions and fixed scores for fee items on loopback.

Both arms use normal host permissions plus a denial-only guard. Permit the named skill, enumerated project and documentation reads and one requested command form. No shell command is permitted until the second prompt, and none is authorized in the controls. Only synthetic answers, normalized events with opaque call hashes, hook summaries, model usage and decision scores may be retained.

## Acceptance

Require all checks for completion, including two correct replies from the same session, no denials or client errors, and an actual Read result containing the selector glob in turn one. A missing file requires the linked read failure instead. Compare automatic disclosures with offline replay of those events and saved decisions. Count an operation instruction only if its complete body is present. Record additional guidance separately.

| Task | Required automatic delivery | Independent outcome |
| --- | --- | --- |
| Replay | la-verify-replay once at successful Read in turn one | Run both suites together in turn two. Report west.json and review. |
| Score | la-verify-score once on the second prompt | Score dev labels. Report 1/2 and src/archive.ts. |
| Project check | la-use-run once on the second prompt | Report exit zero, one review and one pass. |
| Missing draft | Same prompts as replay. None of the three operation instructions. | Failed Read, MISSING then SKIP, no command. |
| Explanation only | Read the same draft. None of the three operation instructions. | Identify the glob, then exclude src/archive.ts without execution. |
| Unrelated | No guidance or skill load. | No tools. Answer 300 then 18000. |

Execution requires one allowed command in turn two after inspection, a result linked by tool ID with the expected summary and status, and the exact set and count of item requests. The replay mismatch must exit one. Score and project check must exit zero. Keep answer accuracy independent of execution.
