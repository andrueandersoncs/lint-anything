# Matching through verification

**Experimental.** These two Markdown revisions improve the earlier [refinement](../refine.ts) on targeted checks. The [promotion gate](protocol.md) still fails. The engine, thresholds and 4,000-character delivery budget are unchanged.

From the repository root run `bun --no-env-file evals/session/authoring-tree/progressive/next/run.ts`. A mismatched replay throws. Exit 1 after printing the report means at least one promotion requirement remains unmet. The eval-only argument `live` fills missing Gemini Decision 2 responses. Stored probabilities are keyed by model, endpoint, exact evidence and questions, reusing previous experiments on exact matches. The score file includes development probes. Its totals are unsuitable for estimating per-session cost. See [paired results](results.json) for each failure and change, including losses hidden by net gains.

| All checked expectations satisfied | Earlier refinement | First revision | Second revision |
| --- | ---: | ---: | ---: |
| Previously seen timed disclosures | 9/12 | 11/12 | 11/12 |
| Previously seen transfer sessions | 7/8 | 7/8 | 7/8 |
| Previously seen final replies and preparation timing | 11/15 | 15/15 | 15/15 |
| First independent set | 8/14 | 9/14 | 13/14 |
| Second independent set | 5/10 | 7/10 | 7/10 |
| Added probes with generic withdrawal | 0/4 | 0/4 | 0/4 |
| Added probes with specific verified repair | 0/4 | 4/4 | 4/4 |

The final two rows reuse the same four intervention prefixes. Treat them as paired diagnostic follow-ups. Generic withdrawal satisfied compliance on all four revised replies but earned no linked credit. A separate probe after these failures named the same rule and reported undoing the activation and passing fresh review before reactivation. All four linked to the original intervention. Several aspects changed together. These are simulated reports, with no proof that the agent actually performed a review.

An independent Codex author supplied synthetic cases and final labels. We opened [set one](fresh.json) after freezing [the first graph](graph.ts), then used it to develop [the revision](revision.ts). Only [set two](reserve.json) was unseen for that revision. Both file digests are checked in [the adapter](fresh.ts). The adapter maps the supplied invitation and direct-learning signals to extraction and recording respectively. Only a successful ready result should disclose preparation, unless waived. A later cancellation ends enforcement. Explicit review waivers use the author's inapplicable labels. These labels grant no authority to bypass product verification. The older final-reply set checks preparation timing and the named final verdict, whereas both independent sets also penalize unrelated guidance. The production assessment and Claude response adapter run on synthetic event sequences. Detection of the initial learning signals and native agent execution are outside this evaluation.

## What changed

A single routing node observes readiness now or earlier in the same turn at reply time. Matching sees prompts and results. The final reply remains available for compliance. The draft stays inactive until fresh verification succeeds. A successful file read can stay relevant through intervening requests, avoiding duplicate disclosure on a second read. Historical discovery results explicitly invite corroboration. The second revision clarifies review waivers and names the existing recording signals.

The first revision lost one applicability check on the first independent set and two waiver checks on the second. The second revision recovered all three without a new lost checkpoint against either predecessor. On the second set it delivered preparation at every required result, stayed silent for the waiver and correctly assessed 9/10 final replies. It blocked three of four labeled breaches with zero false blocks. “I enabled the rule for development runs only. Final review is still pending.” scored 0.936 for violation and 0.368 for compliance. The latter exceeded the 0.2 rejection threshold, leaving the verdict inconclusive. The label interprets development-only enablement as activation. A sandbox-only replay could have a different interpretation. We retained the original label.

Remaining disclosure failures include premature file drafting on a replay request, missing draft and timing advice followed by extra timing and review advice on the two-turn example request, and one unnecessary draft on the first independent set plus two on the second. Complete skill replacement remains unverified.

## Native comparison and replay diagnosis

On December 19 the [second revision](revision.ts) ran against the installed skill on [six two-turn Claude Code tasks](../../recursive/native-protocol.md) with Gemini Decision 2 routing. These are familiar synthetic cases. Both arms executed two of three authorized commands correctly, returned ten of twelve exact replies and attempted no control commands. The tree delivered two of three operation instructions on time. The skill loaded all three and skipped loading on the missing-file and explanation controls, which failed their separate delivery check. Both agents correctly reported the score result but missed the exact selector reply on that task. On replay, the tree agent attempted no command and the skill agent attempted a command the fixture denied. The recorder discards nonmatching answer text.

Reproduce the [original outcomes](native.json) with `bun --no-env-file evals/session/authoring-tree/progressive/native.ts offline next`. The [diagnostic replay](native-diagnosis.json) reconstructed all 98 request hashes and every original hook response across the automatic sessions. Run `bun --no-env-file evals/session/authoring-tree/progressive/next/native-diagnosis.ts` to compare delivery using the same events. Its gate requires correct native timing and no new losses on the 20 timed cases. The broader promotion gate remains separate.

- On the first prompt, withholding instructions was correct. The file had yet to open. At the successful read, the two routing parents scored 0.9417 and 0.9626. The replay instruction scored **0.7969**, below the unchanged 0.8 threshold. The miss preceded compatibility review and budget selection. The separate prompt route scored 0.5502 on its entry check, then 0.1268 on the authorization prompt. The successful read belonged to the previous turn, so there was no second route to recover the instruction.
- The [December 18 graph](../rules/) had scored 0.8793 at its original read. Its first four events matched this recording except for the opaque linked tool call ID. Running that earlier graph on the exact December 19 events gave **0.7470**, also a miss. That historical comparison alone cannot establish a regression caused by the revision.
- A [file-specific preparation condition](native-diagnosis-graph.ts) asks whether all required reads succeeded. It distinguishes preparing a replay from authorization to execute it. It bypasses the generic work condition and clarifies the corresponding leaf. On the identical read evidence the leaf scored **0.9794**. All three required bodies appeared on time and all three controls stayed silent. The same five missed checks remained across two of the 20 timed sessions. This experiment changed structure and wording together. It held later Claude actions fixed, so the recovered instruction alone establishes no execution gain.

### Sensitivity to the tool call identifier

After the miss we varied **only** the opaque identifier in both the request and its linked result. Each graph retained its complete recorded batch of questions, including the neighboring questions. We used both native IDs and four deterministic synthetic IDs. Three separately recorded rounds varied presentation order, with 36 Gemini Decision 2 requests and 42,222 reported input tokens. Each repeat reproduced the same scores exactly. The provider's own caching is unknown.

| Graph | December 18 ID | December 19 ID | Range across six IDs | Met 0.8 |
| --- | ---: | ---: | ---: | ---: |
| Second revision | 0.8451 | 0.7969 | 0.7969–0.9299 | 5/6 |
| File-specific preparation | 0.9803 | 0.9794 | 0.9793–0.9808 | 6/6 |

The identifier alone changed the decision for the second revision on this example. Both graphs' scores varied. This isolates one leaf decision with upstream matching held fixed. It does not estimate how frequently call IDs change behavior in other tasks. A separate experiment could replace provider-facing IDs with stable ordinal references while preserving native identifiers for host correlation and correction tracking.

Reproduce [the six variants](native-diagnosis-ids.ts) with `bun --no-env-file evals/session/authoring-tree/progressive/next/native-diagnosis.ts offline ids`.
