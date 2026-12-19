# Correcting both missed and unwanted invitations

December 19, 2026 · AC 3.1 · [First protocol](protocol.md) · [Revised candidate protocol](validation/protocol.md)

**The original qualification failed.** The revised graphs fixed the original five errors. The live timing comparison failed. The test checkout used the same six commands as the two local Codex installations, with synthetic payloads and an isolated candidate package. This measures command behavior, not human submission through the desktop UI.

Subsequently the user approved [separate local development and public qualification](../../../../../../../../docs/design.md#local-development-and-public-qualification). The two development installations now use the candidate. See the [follow-up checks](../../../../../../regression/README.md#check-the-live-development-session). The recorded failures below still count.

## What the agent changed

A field can look like assent even after the user cancels the proposal in the final request. Another field may specify the layout of a single document. The new optional `turn` graph checks the comments together with the final request before a mixed-message practice invitation. It can only withhold the invitation. Conditions can combine earlier decisions without asking the model again. The [final veto](narrow.md) requires supporting evidence of a length or page constraint for the layout branch. Its other branch checks for reversal. Neither can suppress a confirmed substantive reporting requirement through this graph.

The revised [recovery condition](recovery.md) recognizes instructions to supply evidence with individual results. The agent proposed the graphs and examples. The [packaged helper](package.ts) used Gemini Decision 2 decisions for selection, retained earlier examples, checked fresh contrasts and verified each version in a temporary checkout. Failed drafts and stale confirmations leave the previous version in place. The runtime also needed changes to expose whole-turn evidence, recheck uncertain coverage for a confirmed method and allow an independently verified field to recover after whole-turn novelty fails. These results measure the combined change.

## Paired development checks

* Compared with b0dbe73 and the earlier project conditions, the [final regression](narrow-regression.json) moved from 507 to 510 of 510 desired suggestions and from two to zero unwanted suggestions on 614 negatives. No direct recording, file suggestions or blocks. The extra estimated Decision 2 input cost was $0.0153 per thousand prompts at $0.10 per million reported input tokens. This set includes dependent controls and inspected examples.
* The three [recovered methods](methods.json) were chart provenance and update time, camera settings from EXIF, and before/after timetable comparisons. The two negatives were a single report layout and an approval withdrawn later in the request. The latter includes “going forward”, so the intended label is debatable. It was kept unchanged.
* The [first veto](initial.json) fixed those five cases but also suppressed 12 valid invitations. All 12 were restored before the first fresh comparison. The [28 extraction checks](validation/method-results.json) include [25 earlier cases](validation/previous-results.json). All 28 resulted in correctly attributed inactive proposals. No declined alternative was recorded.

## First blind comparison

On [144 new prompts](independent.json), the installed hook offered 55/72 valid practices and the candidate offered 65/72. It gained 12, lost two and issued one extra file suggestion alongside a valid session suggestion. All 72 negatives stayed silent. The lower confidence bound for the recall gain was 4.17 points, below the required five. Two panel-generation calls failed before producing batches. Only those missing batches were regenerated. The desktop and paired runs each encountered a five-second model timeout while running concurrently. They resumed serially with the same inputs and all completed decisions retained.

The [immediate predecessor](comparison.json) offered 69/72. The original veto suppressed four requests for a material total, arithmetic steps, diagnostic structure and repair-note ordering. The [narrower revision](narrow.json) passed separate [verification](narrow-check.json) and [restored all four](repair.json). The other three misses were already present. Two stopped at uncertain novelty for a dated backup and reporting skipped rows. The third missed an instruction to include a reproducible command in a bug report. Both versions also offered a file convention when the user asked for unit conversion factors in code comments. That is plausible as a file rule, but the protocol counts any such offer as unwanted. These 144 prompts became development cases for the revision.

## Codex timing and delivery

Both candidates passed the [eight command scenarios](../desktop.ts) with all 11 project session rules, including five separate equivalent-rule checks. The model proxy reused identical recorded responses. The [first 21 uncached pairs](latency.json) passed. The [revised 11 probes](validation/timing.json) also passed. In the [revised 21 pairs](validation/latency.json), all 21 invitations appeared but spruce was interrupted after 5,045 ms with incomplete trace and usage data. The next slowest case took 4,218 ms, also over the four-second p95 limit. [Six follow-up pairs](validation/interrupted.json) alternated spruce and i17. All completed in under 1.26 seconds on the candidate. This does not establish why the original request stalled or replace the failed run.

## Second blind comparison

The [frozen revision](validation/protocol.md) used the same packaged hook and a new verified turn graph. Claude Sonnet 5.5 generated another 12 domains with 12 examples each before Gemini Decision 2 scored them. All labels were retained. Each arm ran on the same synthetic prompts. Identical model inputs reused a recorded answer and were charged to each arm. These are invitation counts, not measures of accepted rules or downstream agent behavior.

| Hook | Desired invitations out of 72 | Unwanted session invitations out of 72 negatives | Extra file invitations |
| --- | ---: | ---: | ---: |
| Installed 3f0282d | 63 | 4 | 2 |
| Prior candidate b0dbe73 with earlier conditions | 70 | 3 | 0 |
| Revised candidate | 70 | 1 | 0 |

[Compared with installed](validation/independent.json), seven valid invitations were gained and none lost. The paired 95% interval for recall improvement was 4.17 to 16.67 percentage points. The lower bound missed the required five points. Added estimated decision-model input cost was $0.082 per thousand prompts, with an upper bound of $0.093. No direct writes or interventions were reported. [Compared with the prior candidate](validation/comparison.json), no correct invitations were lost and two unwanted invitations disappeared. No new unwanted suggestions appeared.

The three remaining errors were present in both references. Traces show why.

* `validation-7-3` asked for units and dates in chart titles. The mixed branch recognized a software feature and the recovery graph did not nominate the instruction.
* `validation-7-5` asked for a list of assumptions. The novelty score was 0.748 and the coverage score was 0.228. Both were uncertain, so a new method could not be established.
* `validation-0-8` revoked an offer to give reasons for edits and asked for timecodes going forward. The reversal scored 0.137. The benchmark treats this as withdrawal. A future assessment should distinguish learning the withdrawn proposal from learning a replacement instruction. The invitation alone does not establish which one would have been recorded.

## Reproduction

Use the [local runner](../../../../../../regression/README.md) from the repository root. Its historical studies compare archived outputs exactly and report release eligibility separately. The old 980- and 144-case comparisons use the archived b0dbe73 hook. The current package is checked on all those cases in `regression.ts`. To inspect the recorded node decisions after building and packing the project, run the following.

```sh
D=evals/session/authoring-tree/passages/mixed/detector/recovery/precision
bun --no-env-file "$D/package.ts"
bun --no-env-file "$D/check.ts"
bun --no-env-file "$D/comparison.ts" offline validation trace
bun --no-env-file "$D/../desktop.ts" offline narrow
```

The following strict checks should exit nonzero for this recorded release. Replaying with `reproduce` only verifies that the failure has not changed.

```sh
bun --no-env-file "$D/validation/independent.ts"
bun --no-env-file "$D/../../../latency.ts" offline narrow
```
