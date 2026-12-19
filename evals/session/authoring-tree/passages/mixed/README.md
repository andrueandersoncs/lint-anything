# Live learning from mixed annotations

December 19, 2026 · [AC 3.1](../../../../../docs/design.md) · [Protocol and candidate freezes](protocol.md)

The outcome is a single invitation to extract a possible practice. A successful hook needs a usable, session-bound source containing the original human fields in order. Recording a practice and activating a rule are later decisions. These trials use synthetic prompts and the packaged Codex hook. They do not measure desktop capture or the rate at which a coding agent authors a useful rule.

## Direct procedures · follow-up to 889ce73

The [direct procedure revision](direct/README.md) recovered the three remaining instructions and recorded each as an inactive draft with the right source. All 222 eligible cases, 258 negative cases and 68 dependent controls passed. On [144 new cases](direct/independent.json) the first candidate improved recall from 51/72 to 70/72 but produced five unwanted offers. After inspection and repair all 144 passed as regressions.

[Independent confirmation](direct/confirmation/README.md) tested the revision on another 144 synthetic cases from different domains. Valid invitations rose from 56/72 to 70/72. One unwanted invitation and a separate timeout prevented deployment. The local suite now checks the current package on all 836 cases and keeps both first exposures separate from development results.

## Short endorsements · follow-up to daa3780

On the same 480 regression fixtures, 889ce73 offered review for **219/222** eligible methods, up from 209. All 258 negative cases stayed silent. The ten [previously missed endorsements](approval-cases.json) moved from 0/10 to 10/10. No correct outcomes were lost. The three remaining misses, mf-045, mf-073 and mf-116, are direct instructions in software tasks. These are inspected cases. This follow-up does not change the failed blind qualifications below.

The initial detector could lose an acceptance such as “go with this” alongside unrelated feature requests. The first isolated comparison recovered five endorsements. It missed techniques phrased as suggestions. Asking separately about a concrete procedure and the person doing it recovered nine. Showing the other paired suggestions when resolving a refusal recovered mf-037, where the human declined a community feed and accepted an investigation method.

The paired comparison at 889ce73 built the previous hook from daa3780, checked its results against the previous snapshots and stored [changed observations](endorsements.json) by ID. It requires every positive endorsement, preserves each earlier success and rejects any unwanted invitation. Across the 480 prompts it counted 2,648 → 2,889 provider requests and 1,528,687 → 1,592,132 input tokens. At the assumed $0.10 per million decision-model input tokens the added estimate is $0.013 per thousand mixed prompts.

- [Fresh timing trial](approval-timing.json) used one uncached Gemini Decision 2 run per hook for each of the ten misses, alternating execution order. All 20 outcomes agreed with replay. Median paired increase was 441 ms [286, 502], candidate p95 was 1,596 ms and there were no timeouts. The ten selected cases required 59 → 98 provider requests.
- [Controls](approval-controls.json) change just the reply, the selection or a later restriction. Each of ten tasks has five variants covering refusal, a question, a vague proposal, withdrawal and no learning. These share the original tasks. The previous hook produced three unwanted file suggestions, mf-018-question, mf-029-declined and mf-029-question. All three were classified as implicit code objections without preceding work. Requiring evidence of a file convention in that situation left all 50 controls silent.
- [Extraction and recording](approval-results.json) used prewritten proposals. Initially mf-066 lacked whole-turn support (0.682) despite clear support in the paired comment (0.966). On uncertain support with no objection the revised helper separately checks the paraphrase and any added obligation. The same field must pass attribution. All ten practices reached one correctly attributed, inactive draft each in disposable checkouts. No alternative received a lead. A coding agent's ability to generate those proposals is a separate question.

## Findings and revisions

The reference hook at 3f0282d stopped before checking the surviving method on all nine original misses. Eight went through the restriction path. The ninth fell below the ordinary feedback threshold. A refusal of one suggestion could make an unrelated request look temporary or dilute the initial score for the method.

The first [development attempt](initial.json) recovered eight. The last case, i17, put a formatting instruction in a comment alongside a refusal and a factual question. Checking the human fields separately recovered it. The first unseen comparison recovered four more cases. Its lower bound missed the target. A sound recorder feature also caused a file convention suggestion in both versions. We retained both results and revised the detector.

The second version checked human permission across the turn, required an explicit assignment and no withdrawal for the same field when uncertain, and checked proposed file conventions. It recovered the comparison method in mx28 and silenced the recorder suggestion. Five misses on the next panel all combined a product change with a work method. The final version checks who performs the procedure. An explicitly accepted proposal can clarify the task. Quoted text alone cannot authorize learning.

| First exposure to each panel | Reference invitations | Candidate invitations | Paired gain in percentage points, 95% interval | Unwanted candidate offers |
| --- | ---: | ---: | ---: | ---: |
| [First](first/independent.json) plus [controls](first/control-results.json) | 19/24 | 23/24 | +16.7 [4.2, 33.3] | 0/60 session, 1/60 file |
| [Second](second/confirmed.json) | 41/48 | 43/48 | +4.2 [0, 10.4] | 0/48 |
| [Third](third/transfer-results.json) | 52/60 | 57/60 | +8.3 [0, 16.7] | 3/60 session, 2 extra file suggestions on positives |
| [Fourth](fourth/final-results.json) | 49/72 | 57/72 | +11.1 [2.8, 20.8] | 0/72 |

The third version recovered six cases but lost mt-113, where a refusal concerned publication of meeting notes. It newly mistook an instruction to teaching staff in mt-064 for an assistant method. Both versions also misread a procedure for judges and a declined proposal, and issued two duplicate file suggestions. The revised hook checks the person responsible for the method and separately checks whether an ambiguous refusal is limited to a particular proposal. A strong turn-wide veto ends learning. A second file suggestion alongside an invitation needs its own evidence.

The fourth comparison gained ten cases but lost mf-089 and mf-142. The former requested checking the earliest printed account of a legend. The latter required two independent checks before merging museum records. In both, the initial method was clear and both restriction checks passed. An ambiguous exclusion triggered another classification that failed to confirm the method. The lower bound also fell short of the required five points. Zero new unwanted invitations in 72 negatives gives a one-sided 95% upper bound of 4.08%. Extra decision-model input cost was estimated at $0.046 per thousand mixed prompts [0.040, 0.053]. **None of the four blind comparisons qualified.**

## Regression results after repair

The repair preserves an already clear assignment when the human and contextual restriction checks both pass and the broader exclusion is uncertain. A separate file convention can still accompany a practice when the agent receives an explicit code correction or approval.

Across 480 inspected fixtures, 170/222 valid invitations rose to 209/222. The revised hook lost no correct invitation and issued none on 258 negatives. Unwanted session invitations fell from two to zero and extra file suggestions from nine to zero. The [development](development.json), [first](independent.json), [second](confirmed.json) and [third](transfer-results.json) panels now yield 18/18, 24/24, 48/48 and 60/60 valid invitations. The [controls](control-results.json) remain silent. This is regression coverage after inspection. It cannot establish performance on new conversations.

The [fourth replay](final-results.json) recovered both losses for 59/72. Requests reached 24/24, direct comments 21/24 and endorsements 14/24. The hook last evaluated the following stages on the remaining misses.

| Last check reached | Case IDs |
| --- | --- |
| Initial classification | mf-018, mf-075, mf-090 |
| Independent instruction and who performs it | mf-037, mf-066, mf-073, mf-132 |
| Individual human fields | mf-045, mf-061, mf-087, mf-116, mf-140 |
| Whether a rule already covers the instruction | mf-029 |

We tried including selections in every field check, changing the withdrawal question and reconsidering weak method scores on product tasks. We rejected this combined change. It gained mf-090 and mf-116, lost mx28 and mf-059, and incorrectly invited a lesson from vague praise in mf-129. These five case outcomes are covered by paired replay. A useful next study would vary only the context supplied for terse endorsements and follow them through the check for existing rules.

## Additional checks

- [Downstream evaluation](extract.ts) supplies one independently written practice and one declined alternative per recovered development case. Gemini Decision 2 accepted 9/9 intended practices for extraction and inactive recording, with 0/9 declined leads and zero misattributed records. The saved candidate has one supporting session and no raw excerpts. See [per-case results](extract-results.json).
- [Packaged integration](../../../annotation-learning.ts) covers 34 mixed turns with controlled decisions, including 12 immediate matching disclosures and 11 suppressed parallel file suggestions. A broken rule, a missing answer and a real five-second timeout cannot issue learning guidance. The hook withholds a duplicate file suggestion and delivers three independently supported ones.
- [Uncached timings](latency.json) on the original 18 eligible cases used fresh Gemini Decision 2 calls in both arms. All 36 outcomes agreed with replay. Median paired increase was 211 ms (95% interval −81 to 312 ms), candidate p95 was 770 ms and neither arm hit a deadline. Requests rose from 77 to 110. The fixture has one unrelated rule. This does not establish performance in large hierarchies.

## Local reproduction

Run `bun --no-env-file evals/session/regression/local.ts 889ce73` from the repository root. The runner builds and packs an isolated checkout, then invokes [paired replay](run.ts), [extraction](extract.ts) and [timing verification](latency.ts). The historical [invitation comparison](../invitations.ts) builds both archived revisions. To repeat the ten paired timings with paid model calls, run `bun evals/session/authoring-tree/passages/mixed/latency.ts live approvals`.

The [qualification check](qualification.ts) exits 1 on the first-exposure results. The local suite passes `reproduce` to verify all four frozen results and their paired references while reporting each failed gate. Replaying the current hook remains mandatory and fails on individual regressions.

The live mode of run.ts or extract.ts fills only missing Gemini decisions. Identical inputs reuse the same scores. The cost estimate counts each invocation in each arm independently. The live mode of latency.ts performs a fresh paid run and replaces its timing record. The direct and confirmation timing records are frozen against overwrite. Offline timing verification checks the saved observations and thresholds, without asserting fresh network speed. Missing responses, changed case outcomes, unusable sources, unexpected blocks and unapproved direct learning fail the checks.
