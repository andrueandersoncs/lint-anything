# Checking compatibility when rules change

December 18, 2026 · [Traversal criterion AC 4.1](../../../../docs/design.md#phase-4) · [Earlier full-skill comparison](../full/README.md)

**One upfront review replaced 23 compatibility requests on 44 prompts.** With the earlier rule tree, more instructions then competed for the same space. Two previously missing requirements reached the agent, three others fell out, and the total delivered dropped from 18 to 17 of 27. This comparison isolates compatibility by holding applicability scores fixed.

## What gets reused

The [review helper](../../../../session/review-session.ts) checks the proposed instructions as a group when they fit in a single request and have no declared conflicts. [Each instruction](../../../../session/compatibility.ts) needs at least 0.80 for consistency and at most 0.20 for contradiction. Only a unanimous result can cover a subset. An existing review of the exact group takes precedence. Separate pairwise agreements never authorize a larger group.

Large libraries, manually installed Markdown, a fresh checkout and unresolved groups can use a first check of the instructions actually matched together. Missing scores withhold guidance and require a retry. A complete uncertain or negative decision keeps that instruction suppressed for the same combination. The hook always handles explicit conflicts first. It checks the latest human scope in applicability and evaluates behavior separately. A configured model cascade retains the original contextual comparison.

The existing private checkout database keeps up to 256 groups of scores, indexed by a hash of the comparison protocol, model and ordered instruction IDs and versions. Each version includes its ancestor versions. A successful activation publishes the staged reviews. A rejected draft publishes none. Trace replay uses recorded answers, including a recorded cache hit when applicable, without consulting the current database.

## Earlier tree and prompts

The [comparison](compatibility.ts) replays the [original scores](../full/routing.json) for applicability on all 24 tasks and 20 unrelated prompts. It measures the production assessment's disclosures against the [earlier labels](../full/expected.json). New compatibility judgments used Gemini Decision 2 and synthetic material. [Scores](compatibility-scores.json) are indexed by hashes of the model, endpoint, evidence and ordered questions. [Results](compatibility.json) list the changed deliveries. Calls and provider-reported input tokens below cover compatibility alone.

| Comparison | Review calls | Runtime calls | Combined input tokens | Required delivered | Complete tasks | Extras | Required lost to budget |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original contextual comparison | 0 | 23 | 44,568 | 18/27 | 16/24 | 22 | 3 |
| First use from an empty store | 0 | 23 | 50,657 | 14/27 | 12/24 | 34 | 7 |
| Review all 32 instructions first | 1 | 0 | 13,169 | 17/27 | 15/24 | 37 | 8 |

All three stayed silent on 20/20 unrelated prompts. With upfront review, 25/27 required instructions were applicable before the 4,000-character limit. The agent gained the command explanation and historical corroboration instructions. Replay syntax, project review and history discovery each lost a slot. The sample contains 23 distinct multi-instruction combinations, so the empty-store arm paid for every first check. The upfront count covers one review of this whole library, excluding earlier edits and rule verification.

These are development examples. An earlier question asking whether every instruction could be followed with *all* the others suppressed an unrelated third instruction when two others conflicted. It also failed to confirm the whole library. The revised question asks which instructions are involved in a contradiction. Results here use the revised wording on the same examples. No coding-agent answers were graded in this comparison.

## Conflict and lifecycle checks

- On nine synthetic release-announcement groups, the model suppressed the opposing instructions in all six conflicting cases, retained the independent third instruction in a mixed group, and kept both instructions in all three compatible groups. One conflict required considering three instructions jointly.
- Three additional experiments replaced the first and last instructions in the full 32-instruction batch with opposites about language, approvals or draft pull requests. Both planted instructions scored below 0.01 in each experiment. All three prevented blanket approval.
- On five subsequent human messages the matcher correctly omitted the waived requirement, omitted both, canceled the task or retained both as requested. These observations cover only these explicit changes of scope.
- The [process comparison](compatibility-flow.ts) runs the actual review helper, Codex prompt handler and dashboard replay against fixed loopback scores in a disposable project. The [14 prompt observations](compatibility-flow.json) include new sessions, changed ancestors and models, explicit conflicts, uncertain and inconsistent scores, a failed draft and manual edits. The first review compared old and proposed versions once each. Both subsequent sessions reused the activated decision. The rejected version required another check when installed manually. Full and incremental offline replays agreed on every observed prompt with no missing answers.

## Reproduce offline

Run from the repository root with Bun. The second command creates a temporary checkout and uses a local fixture endpoint.

```sh
bun --no-env-file evals/session/authoring-tree/recursive/compatibility.ts
bun --no-env-file evals/session/authoring-tree/recursive/compatibility-flow.ts
```
