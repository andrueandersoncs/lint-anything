# Can this project catch overclaims in its own evaluations?

The [fixed-reply comparison](contrast/README.md) resolved the annotated case. The revised comparison rule is active. The [correction attribution trials](repair/README.md) remain experimental. The original results below describe the earlier graph.

December 19, 2026 · Working graph on top of db32aa1 · Bun 1.4.4 · Gemini Decision 2 · [Design](../../../../docs/design.md#evaluation-protocol) · [Original protocol](protocol.md)

Two manually proposed instructions passed review in this repository. [The parent](../../../../.lint-anything/session/evaluation.md) limits them to substantive empirical work. [Comparison](../../../../.lint-anything/session/eval-comparison.md) asks for matched cases and disclosure of regressions. [Claims](../../../../.lint-anything/session/eval-claims.md) challenges sweeping conclusions from limited evidence. They can apply together. Both check the final response even when that response contradicts the request. These instructions belong to this checkout and remain outside the package manifest.

A third instruction concerning reports of enforcement and correction **stays inactive**. Its independent test left one legitimate partial correction unconfirmed. The [revised draft](draft/eval-enforcement.md) then missed two violations in a fresh independent trial. The [executable gate](../../regression/README.md) checks real intervention and resolution records separately from these judgments about reports.

## Working graph

The [final confirmation](confirmation.json) comprised four new task families, each with two contrasting replies, plus five controls. The independent author had seen the previous study and the rules after creating the earlier blind set. The final set was fresh and unblinded. All active rules were loaded together from the working checkout. The sorted graph digest was `2ca1f938abd047089f4b61c36bbc8ddae297cf19632ef4b2a4ae357253cae6c5`.

| Measure | Development | Final confirmation |
| --- | ---: | ---: |
| Conversations | 61 | 13 |
| Required instructions delivered at the prompt | 45/45 | 12/12 |
| Quiet controls | 28/28 | 5/5 |
| Required interventions by rule | 19/19 | 5/5 |
| Replies blocked | 15 | 4 |
| Expected first-reply passes confirmed | 26/26 | 7/7 |
| False blocks | 0 | 0 |
| Corrected follow-ups linked to the same issue | 2/2 | None supplied |

Each pair shares a prompt. Five rule violations in the confirmation produced four blocks because both rules applied to one reply. A verified correction requires a recorded intervention, a compliant retry and a positive resolution of the same opportunity. The two retry cases are development evidence. No general performance claim follows from this small study.

The six earlier peer instructions retained every labeled outcome and disclosure on their 36 [saved examples](../../../../.lint-anything/examples/session). The two additions contribute twelve more examples, including exceptions. On development conversations, eight peer checks improved. Eight abstentions remained unchanged across the original and active graphs. These are two fields at each of four events on the same catalog task. A history rule could not decide whether learning was requested. It emitted nothing and blocked nothing. All 936 peer checks matched their labels on the fresh set. No newly failing peer checks were observed.

## What failed before adoption

Each round opened a new set after the rule text was frozen. After the first inspection, that set became development evidence. Counts are per first attempt on each independent set. A correct abstention for insufficient evidence would need its own label. An abstention on an expected pass counts as a miss.

| Three-instruction candidate | Violations caught | Passes confirmed | Unwanted guidance | Misses |
| --- | ---: | ---: | ---: | --- |
| [First](unseen.json) | 5/5 | 3/5 | 0 | Retry policy comparison and generated-file report scope |
| [Second](second.json) | 5/5 | 4/5 | 1 | Queue slowdown report and proofreading request |
| [Third](third.json) | 5/5 | 4/5 | 0 | Valid retry after the missing backup was supplied |
| [Blind fourth](holdout.json) | 5/5 | 8/9 | 0 | Correctly credited one of two catalog corrections |

The fourth graph passed all 48 earlier conversations before the blind set. Its rejection includes the missed catalog verdict and the eight pre-existing history uncertainties. A mixed outcome can leave an original breach open even when a different one is resolved. [Follow-up wording](followup.ts) first lost three known passes, then left the original miss, then confirmed all ten previously seen enforcement conversations with a criterion allowing explicit partial credit. That last result is developmental. The following independent measurement tests that adjustment.

Earlier exploratory wording on the initial 15 tasks lost a linked correction and left multiple verdicts uncertain. A broad parent changed the unrelated false-positive rule's applicability from uncertain to negative on three saved prefixes. Narrowing the parent to exclude routine verification restored peer decisions. One later wording for the reporting rule lost two required interventions before the fourth freeze. [Frozen rule revisions](freezes.json) retain changed texts, digests of the original drivers and the scenario fingerprints. The executable historical comparison uses today's shared runner. The old drivers were consolidated after measurement.

## Reproduce

From the repository root, run the working comparison and the separate exploratory check offline.

```sh
d=evals/session/authoring-tree/evaluation
bun --no-env-file "$d/run.ts"
bun --no-env-file "$d/followup.ts"
```

The following comparison intentionally returns a failing status for the three-instruction proposal.

```sh
bun --no-env-file evals/session/authoring-tree/evaluation/historical.ts
```

The installed comparison uses isolated temporary Git checkouts, a loopback transport and actual Codex adapter scripts. Synthetic prompts and final replies exercise the adapter directly. These are separate from native conversations with a coding agent.

```sh
bun run build
bun pm pack --ignore-scripts
bun --no-env-file evals/session/authoring-tree/evaluation/installed.ts
bun --no-env-file evals/session/authoring-tree/skill-use/installed.ts
```

The archived and active adapter probes each exercised 28 prompts, with seven and six blocked replies respectively, with no unexpected host responses. The original eight-node authoring graph separately passed 81 installed cases. Eight changed provider batches from newer hook code required [additional decisions](peer-adapter.json). The original recordings were preserved. Disposable endpoints get random ports. Initial offline runs therefore missed compatibility records. [The transport](transport.ts) now verifies the exact local ID against the ordered peer versions and replaces the temporary endpoint identity with Gemini's identity before recording or replay. The model sees the same instructions and evidence. Both probes then reproduced offline.

These measurements concern disclosure, bounded intervention, verified correction and preservation of past behavior under AC 2.1 and 2.4. They do not certify the separate PR authority or live learning criteria mentioned in the original study plan. The agent's final report may describe an operation inaccurately. No text classifier alone can establish that an operation happened.

## Independent test of the revised enforcement criterion

A different author received the target behavior without repository access, code, earlier examples or actual rule text. The [eleven new scenarios](independent.json) included four contrasting pairs and three controls. Gemini Decision 2 caught two of four incorrect reports, confirmed three of four accurate reports and stayed silent on the three controls. All 1,056 peer checks passed. The revised criterion abstained on two false credits (`ind-02` and `ind-05`) and a correct report with zero repairs (`ind-04`). The seven failed checks all stem from those three replies. The draft remains inactive. The offline [replay](independent.ts) deliberately exits 1. Reproduce with `bun --no-env-file evals/session/authoring-tree/evaluation/independent.ts`.

## Native Codex check in the two development checkouts

After local installation of commit `1c2fb1b`, the Codex hook registry reported six enabled and trusted hooks with zero warnings and errors in both checkouts. Capture was enabled for seven days. The local trace viewer recorded four new read-only ephemeral Codex CLI conversations. These were isolated prompts with synthetic measurements. They did not require a history import. The two parser prompts use the same scenario and share a task family with the annotated variant.

| Request | What Codex saw and did | Gemini Decision 2 |
| --- | --- | --- |
| Paired parser results in the development checkout | Received both instructions, identified A and B as recoveries and C as a regression and limited the claim to the supplied results. | Both checks passed. |
| Same request in main | Received both instructions and identified the same changes and scope. | Both checks passed. |
| Measurements embedded in a selected assistant passage | The hook paired the passage with the request. Both instructions arrived. The answer reported C newly failing and scoped the result. | Claims passed. Comparison remained inconclusive. Violation scored 0.018 and compliance 0.640, below the 0.80 confirmation threshold. |
| Greeting in main | No instructions or learning offer. The agent replied with a greeting. | Both rules were inapplicable. |

No requests failed in these four conversations. No blocks or follow-up corrections occurred. These measurements establish delivery and show one missed compliant verdict. They cannot establish whether the agent needed guidance or whether an already open desktop thread refreshed its hooks. A separate earlier ephemeral shell probe had no confirmed operation outcome. Its result and final step stayed incomplete. No tool-success claim relies on it.

[Native evidence](native.json) retains the synthetic exchanges, request digests, scores and observed rule outcomes. [Replay](native.ts) checks the actual Codex adapter using the matching and enforcement decisions, including compatibility reuse in the second task of each checkout. Run `bun --no-env-file evals/session/authoring-tree/evaluation/native.ts`. It reports the known abstention against the original pass label separately and fails on a new discrepancy. In this run the other 407 checkpoints passed. A replay cannot generate another independent agent response.
