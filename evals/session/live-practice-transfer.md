# Two practices from live requests

## Frozen plan

December 17, 2026 · [AC 3.1 and 3.2](../../docs/design.md#phase-4) · [runner and synthetic fixtures](live-practice-transfer.ts) SHA-256 `9967b8d13b444a4b3b6cc57a6d29be6ac02e69dc8b0a60a08a376f1d8f70550a`.

Use one disposable Codex project with the packaged hooks and no active rules. Submit two synthetic investigations in separate sessions. Both ask the agent to cite primary sources and obtain independent review. Provide the same two prewritten hypotheses and an unsupported cost estimate to each extraction. The first session should leave two inactive proposals. Each should have two distinct sources and become eligible for verification after the second session. Verify the stored session and incident identities, origin, scope, synthetic examples and pending status. Neither practice should be treated as a standing instruction. Stop before activation.

In the second session, request both practices in new words, greet the agent and ask for a small spelling change. Expect no hook output on each. Then ask for citations and a new timeline. Require the novelty check to run on both the paraphrase and the new method, with only the latter receiving a new invitation. Extract only the timeline and leave it unrecorded. Expect no further change in the two proposals, active rules or impact counts.

Count a miss at any stage where the observed outcome differs, retaining failed attempts and partial progress. Use Gemini Decision 2 on every allowed decision batch, including the separate artifact detector. Reserve serialized request bytes against a budget of 60,000 reported input tokens. Allow 4.6 seconds per decision batch and retain the packaged hook deadlines. Replay from recorded probabilities by requiring a matching digest for each ordered batch within its stage, full consumption of the ledger and identical observations. The two prompt detectors can run in either order. The reviewer supplied the hypotheses, task labels and synthetic examples before scoring. No coding agent, prior session export or real-world investigation participates.

## First attempt and frozen replication

Both teaching prompts produced one invitation. The [first run](live-practice-transfer.json) extracted both requested methods twice and rejected the unsupported cost estimate twice. The draft scope check refused three of the four sources at recording. It treated the proposed general wording as overreach. Only the second citation recorded. With independent review absent from memory, the paraphrase received another invitation. The greeting and routine edit stayed silent. The new timeline was extracted alone. No proposal reached verification. Replaying the original 37 requests and 19,053 input tokens reproduced all outcomes on the same package before the change.

Repeat on the revised package, keeping all inputs, expected observations, thresholds and stopping rules fixed. The input digest is `2b7c580df270e5df1c0df45faf0f25d1e65a394eb48cd8b9768f20d7a710144a`. This replication uses the new local observation check for recording extracted live methods. Both live attempts use the installed scripts. Reusing the two investigations makes this a regression check on known examples. Preserve the first ledger separately.

## Replication results

**Both practices became eligible for verification after the second session.** The [revised run](live-practice-transfer.revision.json) recorded all four sources. Each was bound to the expected principle, situation, synthetic example pair, live session and incident. Both proposals remained pending. The [new check](../../session/live-practices.ts) asks whether a single method was requested in that situation and whether the proposal adds a step or expands the situation. A separate scope check still applies at activation.

| Stage | First attempt | Revised check |
| --- | ---: | ---: |
| Teaching prompts with exactly one invitation | 2/2 | 2/2 |
| Requested practices extracted | 4/4 | 4/4 |
| Unsupported cost estimates given a source | 0/2 | 0/2 |
| Sources recorded | 1/4 | 4/4 |
| Practices eligible after two sessions | 0/2 | 2/2 |
| Additional invitation on paraphrase | 1 | 0 |
| Additional invitation on greeting or spelling change | 0/2 | 0/2 |
| Only the new timeline given a source | Yes | Yes |
| Provider requests / scores | 37 / 179 | 38 / 178 |
| Reported input tokens | 19,053 | 19,153 |

With both practices already recorded, the repeated request scored 0.129 for novelty. The new timeline scored 0.872, above the 0.8 invitation threshold. No active rule or impact record appeared. The first and revised runs started with identical inputs and reached different candidate states. This comparison cannot isolate the quality of the novelty question itself. The observations measure two scripted sessions on one task family and supply no evidence about rule activation, later guidance or automatic authoring by a coding agent.

## Reproduction

The [first ledger](live-practice-transfer.json) retains the earlier package and runner fingerprints. Its exact replay used that package before the revision. The revision ledger covers the next package. The package digest can change when the package is rebuilt. The request digests, scores consumed and observations must still agree.

With dependencies installed, run the following at the repository root of commit `50b3ac5`. The offline replay matched all 38 requests and all recorded observations under Bun 1.4.4, version 0.12.0. The [December 19 recheck](codex-annotations.md) found that the indexed overlap comparison introduced in `08a8adc` falls outside this ledger.

```sh
bun run build
bun pm pack --ignore-scripts
bun --no-env-file evals/session/live-practice-transfer.ts replay
```

For an authorized repeat, use a disposable checkout with the current ledger absent. Configure `GEMINI_API_KEY` and run `bun evals/session/live-practice-transfer.ts live`. Only the parent runner contacts the provider. The child hooks use a temporary home and a loopback decision endpoint. The ledgers contain digests, probabilities, usage and outcome categories. They exclude provider credentials, hook receipts and original messages.

## December 19 remeasurement

The [December 19 ledger](live-practice-transfer.current.json) uses the same frozen inputs, now including the indexed overlap requests. Gemini Decision 2 answered 38 requests using 19,191 input tokens. No expected stage was missed. The two practices became eligible after independent sessions, the unsupported cost estimate was rejected, and the subsequent greeting and spelling request stayed quiet. The installed offline replay matched all observations. This ledger can be replayed at `9ab8827`. The revision ledger remains unchanged for use with commit `50b3ac5`. The proposals here are synthetic and remain inactive.

## Comparing the method and scope

The [relationship-aware replay](live-practice-transfer.relationships.json) uses the same two teaching sessions and follow-ups. Both proposed practices received two independent observations. The repeated request, greeting and routine edit stayed silent. Only the new timeline request received a new source. Both proposals stayed inactive. The runner now requires individual comparisons for the second session, repeat and new practice. It also checks the actual hook response, issued sources and stored support.

The first implementation mistook the other instruction in a compound request for an extra step and missed the second teaching session. Checking which method the step belongs to restored all 14 expected stages. Gemini Decision 2 used 58 requests and 26,918 input tokens, up from 38 and 19,191. This includes extraction and recording. The result establishes behavior on this fixture and does not measure overall accuracy.
