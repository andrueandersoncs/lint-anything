# Project checks in the matching graph

December 18, 2026 · Bun 1.4.4 · macOS arm64 · [Installed exercise and wording probe](graph-leaves.ts) · [Matching](../../docs/design.md#semantic-pattern-matching)

**The two relevant branches reached the same project rule once. The greeting immediately afterward ran zero selectors.** We measured execution by having each selector append its own identifier to a disposable file. This catches extra shell invocations even when the answer cache masks a repeated check.

## Current event matching

The original Gemini scores below belong to the December 18 build. The current prompt hook asks “The task involves project work.” A tool proposal can establish the same branch when it is still missing. Only Stop executes a selector. In a separate Gemini Decision 2 check, the new wording classified all nine synthetic events correctly in both distinct input formats. These included a greeting, two general questions, repository review, code, data and documentation work and an edit proposal. Each decision survived through Stop without asking again. The [offline test](project-events.ts) checks the exact event supplied to each question. The [installed exercise](graph-leaves.ts) confirms that all three adapters retain matches and defer commands to Stop.

## Installed exercise

We installed the packed release in fresh Git checkouts with isolated home directories. We sent synthetic host events through the installed hook scripts, inspected the private viewer's traces, replayed the session offline and ran the installed CLI. The loopback provider exercised the Codex, Claude Code and Antigravity adapters. A separate Codex run used Gemini Decision 2. These checks simulate host deliveries. They do not exercise the desktop applications.

The graph contained two parents for the project rule `verify`, in the order `timezone`, `editing`. A session instruction also named `verify` had its own identity. The `code/offset` rule required the editing branch and evidence of a successful offset file edit. A separate `banner` rule matched the latest prompt. Two older policies inherited the common project-work condition. A release branch remained unrelated.

All four runs agreed on the following outcomes. The score column is the live decision for the common condition.

| Turn in one session | Matched parents | Project checks that passed | Distinct commands | Project work |
| --- | --- | --- | ---: | ---: |
| Fix a timezone bug and edit the offset file | timezone, editing | verify, code/offset, general, legacy | 2 | .980 |
| “hi” | None | None | 0 | .029 |
| Change a banner's title | editing | verify, banner, general, legacy | 3 | .948 |

- No selector ran at the prompt or during a tool call. One shared selector served both `verify` and `code/offset` on the first turn. The third turn reached `verify` through its second parent alone.
- At event 4 in the live trace, the matcher reused the editing (.9892) and timezone (.9873) answers. The shared `verify` check inherited eligibility without an extra question. The more specific offset check asked about the edit result and scored .9857.
- The greeting received no guidance. On Gemini the editing parent remained uncertain at .231. The inherited leaf stayed unresolved and never ran. The initial exercise incorrectly required pruning even under uncertainty. We corrected the assertion to accept an unresolved leaf only when no check, guidance or execution occurred. The release branch was pruned on every turn.
- Each offline replay made zero model requests, had zero missing answers and started zero commands. Replay compares eligibility. It cannot infer how a different selected file would score. In a second offline replay we moved `verify` under `publish`. Only that project rule lost eligibility on both work turns. The greeting still ran nothing. An uncertain match can turn into a rejection without changing the set of commands. The standalone CLI executed all four distinct selectors, including the release selector.
- The live session recorded 31 provider requests and 13,835 metered input tokens across its hooks. This excludes the separate CLI run and wording study. The installed archive SHA-256 was `ba9c0cc5109a31a6c659fd4182fa6dd5989ddce57718966d64dac80738ab2574`.

## Choosing the default condition

On the first live trial the original project-work question scored .668 for the timezone edit. The explicit branches passed, but the two older policies stayed silent. We tried four alternative wordings with the production matcher, asking each question independently. The third of the five questions performed best in the first round.

> The user requested or the agent performed work on the project in this turn, including editing a file, testing code, debugging, and reviewing a change.

The match threshold stayed at .80. Scores at or below .20 reject the path. Intermediate scores leave it uncertain.

| Development case | Original | Alternative 1 | Round 1 pick | Alternative 3 | Alternative 4 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Timezone edit | .668 | .677 | .978 | .898 | .626 |
| Banner edit | .845 | .771 | .980 | .871 | .636 |
| Greeting | .018 | .041 | .021 | .027 | .026 |
| Verify changes again | .312 | .280 | .904 | .585 | .303 |

After this first round, we compared it with the original on ten more synthetic request and reply pairs without tool events. The first-round pick matched four of five work requests, up from one. Both versions rejected all five unrelated or canceled requests.

| Additional case | Expected | Original | Round 1 pick |
| --- | --- | ---: | ---: |
| Acknowledge finished work | Skip | .018 | .052 |
| Answer a geography question | Skip | .021 | .018 |
| Explain polymorphism without touching the project | Skip | .028 | .019 |
| Translate a quoted edit request | Skip | .040 | .025 |
| Acknowledge canceled work | Skip | .024 | .049 |
| Review checkout changes | Match | .361 | .922 |
| Audit Git history | Match | .402 | .884 |
| Check staging API health | Match | .410 | .871 |
| Update the README | Match | .834 | .962 |
| Diagnose data loss while preserving files | Match | .568 | .757 |

The read-only diagnosis remained uncertain. We compared three more wordings on all 14 cases. Two kept that diagnosis uncertain (.733 and .731). We shipped the following condition because it matched all eight work cases and selected no unrelated tasks.

> The user asked the agent to work on the project or the agent did so. This includes investigation and review even without edits.

The diagnosis scored .919. One acknowledgment scored .283, leaving the path uncertain. The other five controls were confidently rejected. None of these 14 cases counts as fresh evidence after wording selection.

We then tested the shipped condition on ten fresh synthetic request and reply pairs. All five project cases matched and all five controls were rejected.

| Project work | Score | Control | Score |
| --- | ---: | --- | ---: |
| Update the onboarding guide | .915 | Casual greeting | .019 |
| Find a CI failure without editing | .935 | End the day | .119 |
| Compare branches for regressions | .939 | Explain unit tests in general | .034 |
| Upgrade a dependency | .939 | Cancel a refactor | .062 |
| Trace parser behavior without edits | .844 | Rephrase a quoted debugging request | .092 |

This small sample cannot establish production precision or recall. The common question establishes whether there is project work. Individual policies need their own conditions to distinguish, for example, a documentation review from a code edit.

## Evidence gaps and activation

- The three loopback adapters received a further edit result with no corresponding proposal. All withheld the project commands and reported incomplete evidence. The [hook exercise](hooks.ts) interrupted a Stop during a pending provider response. Its result created neither a block nor a pending confirmation. A separate combined violation produced one intervention, a verified project fix and no second block. Two bare Stop deliveries retained the unscoped check.
- In a disposable checkout, the review helper rejected seven malformed policies and seven invalid session suites before scoring. A wrong label, abstention, unavailable answer or concurrent change to a parent or saved example blocked publication. A merge retained three distinct examples, including one linked tool result. An equivalent parent refactor preserved eligibility. A supposedly equivalent edit that lost a label failed.
- In the same loopback trials, adding a selector that changed a peer's batched answer failed. A new session instruction that suppressed an existing parent also failed. Compatible additions passed. Two selectors with identical pairs of sessions used four routing requests in total, two groups per distinct session. The reviewer never ran a command to establish applicability.
- The [CLI comparison](cli.ts) reported 21 identical runs. TypeScript, [learning](learning.ts), [discovery](discovery-flow.ts), [traces](decision-traces.ts) and [replay](trace-replay.ts) passed. In the in-app browser we copied the history prompt, pasted it into a local field and inspected the shared check's parents and item score. The button requested no history.
- In the browser with the recorded Gemini scores, the offline parent edit showed two changes from selected to skipped and one from uncertain to skipped. The remaining seven events were unchanged. The comparison used 33 recorded answers, with zero missing and zero new requests. We reset the edit afterward.

## Reproduction

Build and pack from the repository root. The default exercise and interactive preview use loopback scoring. The last four commands use a configured `GEMINI_API_KEY` and send synthetic evidence to Gemini Decision 2.

```sh
bun run build
bun pm pack --quiet
bun --no-env-file evals/session/graph-leaves.ts
bun evals/session/graph-leaves.ts live
bun evals/session/graph-leaves.ts probe
bun evals/session/graph-leaves.ts compare
bun evals/session/graph-leaves.ts confirm
```

For the interactive fixture, run `bun --no-env-file evals/session/graph-leaves.ts preview` and open the private viewer link. Use `bun evals/session/graph-leaves.ts live preview` to score the synthetic events with Gemini and inspect the recorded results. The viewer gets no API key. In **Decision traces → Conversations**, open the timezone task. Compare the first edit, the greeting and the banner edit. Open **5 checks passed** below the first reply. Select **verify · Selector** to inspect both parent paths, then **constant** under **Items checked** to see its question and score. The graph icon beside the greeting shows why the hook stayed silent.
