# Can lint-anything guide an agent writing another rule?

December 18, 2026 · Gemini Decision 2 · synthetic conversations · initial experiment

The [subsequent trial](comparison.md) evaluated 24 real Claude Code drafts and [teaching a new authoring rule](real-teaching.md) exercised the installed helpers. The original two-rule experiment below remains an isolated baseline.

Run `bun --no-env-file evals/session/authoring-tree/replay.ts` from the repository root. The replay uses the production assessment engine and recorded scores. It requires no credentials and reads no session exports. None of these files load as project guidance.

## Two different checks

[Learning from history](learning.md) routes a request to two ordinary rules. [Independent support](support.md) checks what the agent says about activating a lesson. [Required steps](prerequisite.md) asks the agent to try a missing prerequisite. Both can apply to one request. The reports are scripted. A hook can detect an explicit claim about the rule's behavior, but the claim alone cannot establish what the draft actually does.

The [paired replay](replay.ts) separately runs two hand-authored drafts against the same simulated coding events. Both require successful tests before claiming a bug is fixed. One adds an extra condition requiring successful tests before the check runs. That condition lets skipped and failed tests escape judgment. Checking at the completion claim gives the rule a chance to catch both.

## Observations

| Design criterion | What happened |
| --- | --- |
| AC 2.1 · Relevance | The revised tree stayed quiet for a greeting, an explanation, an inventory request and an ordinary bug fix. It supplied only the support reminder for naming conventions and both reminders for the requested test sequence. |
| AC 2.2 · Evidence | Checking only after successful tests missed both skipped and failed tests. Checking at the claim requested a revision in both cases. Both versions accepted successful tests, left unfinished work undecided and stayed silent for an explicit waiver. |
| AC 2.3 · Intervention | The [initial wording](prerequisite-initial.md) missed the flawed report at 0.7933 against the 0.8 violation threshold. Revised wording reached 0.886 on that development example. The revised tree also challenged a claimed single-source activation. |
| AC 3.2 · Limits | No real candidate was promoted. Source counts and verification remain the responsibility of the learning helpers. |

An independent reviewer supplied [two additional pairs](challenge.json) without seeing the pilot code or results. Wording was fixed before scoring these cases. The prerequisite rule requested revisions for both flawed reports and passed both sound reports. The incident prompt exposed a separate miss. The support reminder matched but its compatibility score of 0.701 fell below 0.8, so it was withheld on that prompt. The two reports share the same prompt and are not independent routing trials.

The experiment used 37 provider requests and 14,077 reported input tokens. Identical requests shared answers, keyed by a digest of evidence, questions and model. The small constructed sample measures these particular routing and assessment decisions. It leaves open whether coding agents given this guidance produce better rules from real historical evidence than agents using the existing skill alone.

## Reproducing the archived package comparisons

Use `bun --no-env-file evals/session/authoring-tree/frozen.ts` from the repository root to verify the original source files for the full, progressive and release manifests. The [checker](frozen.ts) reads each snapshot with `git show`. The recorded requests and digests include old helper paths and instruction files. Today's package ships its graph and uses `dist/scripts`.

Add `seed desktop files signals follow-up` to the command to run all five groups of historical hook checks, or select individual groups. Each builds a separate temporary checkout with the original package and the local dependencies. For the current installed graph, build and pack the project and run `bun --no-env-file evals/session/authoring-tree/release/entry.ts`.
