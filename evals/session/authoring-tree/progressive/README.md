# Progressive disclosure across the authoring hierarchy

See the [new timed trials](next/README.md) and [first-turn and native comparisons](first/README.md) for the follow-up. The earlier results below remain the baseline.

December 18, 2026 · Partial AC 2.1, 2.2, 3.1 and 6.3 · Bun 1.4.4 · Gemini Decision 2 · Claude Code 2.1.347

**Keep the current skill.** Two narrower changes belong in the live learning path. [Reporting](reporting.md) recognizes a specific obligation in the developer's reply even when the human never asked for a new test. [File learning](files.md) checks that a feature request actually establishes a convention for project files. The experimental replacement is confined to disposable checkouts.

## What the agent received

The [revised hierarchy](rules/) contains 29 routing conditions and 41 instructions. It separates preparing a supported candidate from verifying a finished draft. It also separates eight more specific actions, including optimizing a failed replay, rolling back a change, writing worked examples and configuring a secondary model. Direct human questions and observed helper results can reach the same instruction. There are no new runtime actions, custom thresholds or special cases for these tasks.

On the original development tasks it delivered 24/27 required topics with nine extra instructions, versus 23/27 and four extras in [the previous study](../release/README.md). It delivered 12/14 on the earlier review cases and 6/11 supplementary topics. It stayed quiet on 24 development controls. A stricter gate on every root lost 14/27 required topics. The development score cache includes exploratory variants. Only the final graph is frozen.

A separate author wrote the [new prompts, required topics and checks](unseen.json). We froze the [protocol](protocol.md), runner and Markdown before opening them. Each graph ran on the identical 44 requests with unchanged matching, compatibility and 4,000-character limits. The [runner](routes.ts) verifies the actual complete text emitted by the host.

| Fresh first turns | [Earlier graph](unseen-baseline.json) | [Revised graph](unseen-candidate.json) |
| --- | ---: | ---: |
| All required topics with no unrelated instruction, primary | 14/32 | 14/32 |
| Required topics delivered | 22/37 | 27/37 |
| Tasks covering every required topic | 18/32 | 22/32 |
| Unrelated instructions | 9 | 12 |
| Optional instructions | 7 | 7 |
| All instruction bodies | 38 | 48 |
| Controls receiving guidance | 0/12 | 0/12 |
| Total context characters | 52,738 | 59,963 |
| Provider requests and input tokens | 194 and 308,334 | 225 and 388,553 |

Two positive tasks improved on the primary measure and two regressed. The paired 95% interval for the change was −12.5 to +12.5 percentage points. Each topic counts once even if a narrower sibling appears. The revised graph sent two additional bodies on already covered topics. Requiring original instruction IDs instead gives 26/37 and 13/32 clean tasks. On `counterexample`, optimization guidance earned topic credit but omitted the requested history location. The author said the location was unknown.

## Did the information help?

Claude Sonnet 5.5 produced [64 answers](plans.json) in isolated, tool-free sessions with each prompt and only the supplied guidance. A separate reviewer graded [shuffled answers](blind.json) against two predefined facts per prompt without arm labels. The [scores and reasons](grades.json) give 42/64 facts with the earlier graph and 46/64 with the revision. Both got both facts on 19/32 tasks. Six answers improved, five regressed. The paired mean changed by +6.25 percentage points with a descriptive 95% interval of −9.38 to +21.88. The [summary](summary.ts) resamples whole task pairs 10,000 times. The client reported approximately $0.78 total for those drafts. Provider totals count each prompt separately, even when exact matches shared a recorded answer.

The [separate native experiment](native.md) compared the revision with the installed skill across 12 real, two-turn Claude Code sessions. Both delivered on time and executed all three authorized commands correctly. The automatic agent missed one exact reply requirement, giving 2/3 complete operations against 3/3 with the skill. Controls ran no commands.

## When evidence changes

The [ordered study](stages-findings.md) used synthetic messages and tool events. On eight fresh sequences the revision delivered 10/13 topics on time versus 8/13. Both passed 5/8 whole sequences. The revision added four unwanted disclosures. The graph author had seen some labels from a separate 12-session set, so those count as development data.

An independent review exposed two different timing problems.

- On a proposal to extract a lesson, the prompt-only path to recording saw the same evidence twice. Its score moved from 0.675 to 0.801 when the other questions in its batch changed. Recording guidance arrived before the actual helper result.
- The preparation rule could appear at readiness yet never check the final response. The current event at Stop does not carry the successful tool result's signal. A [second path for Stop after a confirmed signal](continuity.md) preserved all 111 earlier event deliveries and caught three of four premature activation claims. It left two compliant replies inconclusive and produced no false blocks.

The [exploratory follow-up](refine.ts) required a direct recording request or a trusted lead, and separated consent questions from operational history discovery. With the additional Stop paths it [passed 7/8 earlier transfer sessions](refine.json) and 9/12 development sessions, with 11/13 and 15/17 on-time deliveries. The 44 first turns lost one required topic, falling to 26/37, with 12 unrelated instructions. Coverage and extras each count the actual delivered roles at each event in this diagnostic. [Omitting the final reply from the Stop path's matching evidence](refine-projected.json) missed all four unsupported activation claims. Neither follow-up is an independent repeat of the frozen comparison.

## Offline reproduction

From the repository root with dependencies installed, build once. The CLI comparison also packs the current code for the installed checks. No calls to model providers or coding agents are needed for replay.

```sh
bunx tsc --noEmit
bun run build
bun --no-env-file evals/session/cli.ts
bun --no-env-file evals/session/hosts.ts
d=evals/session/authoring-tree/progressive
(cd "$d" && shasum -a 256 -c freeze.sha256 stages.sha256)
for study in routes plans summary stages stages-diagnosis native continuity refine local
do
  bun --no-env-file "$d/$study.ts" || exit 1
done
bun --no-env-file "$d/routes.ts" replay unseen
bun --no-env-file "$d/stages.ts" replay transfer
bun --no-env-file "$d/refine.ts" replay projected
for cohort in known pairs reporting
do
  bun --no-env-file "$d/mixed.ts" replay "$cohort" report || exit 1
done
bun --no-env-file "$d/installed.ts" replay reporting checked
bun --no-env-file "$d/installed.ts" replay files checked
```

The [earlier mixed comparison](mixed.md) uses the original verification condition. Historical manifests for the [reporting](reporting.md) and [file](files.md) experiments identify their pre-integration commits. Those snapshots preserve the initial approach, including its regressions.
