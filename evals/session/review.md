# Independent review and disposition

On December 17, 2026 an independent reviewer inspected the changes against the design and ran a local normalization probe before live scoring. The verdict was **changes required**. This table records the findings and subsequent verification. The reviewer later implemented the two learning fixes, so those changes are not independently signed off.

| Finding | Change and evidence |
| --- | --- |
| Some valid Boolean draft flags looked ready. Unknown flags and missing targets could earn correction credit. | [Host normalization](../../session/hosts.ts) recognizes Boolean variants and treats ambiguous proposals as incomplete. [Retry checks](../../session/runtime.ts) require an identified target and matching result. [Twelve packaged checks](hooks.json) cover changed arguments, targetless commands and MCP calls. |
| Live prompts cleared evidence and obligations that replay retained. | [The shared transition](../../session/state.ts) now advances live state, prefix scoring and example verification. The [packaged trial](hooks.ts) preserves an operation across a follow-up, discloses twice in four prompts across a reversal, and ignores a late prior-turn result. |
| Imported messages could become part of a classification instruction. | [Recognition](../../session/learning.ts) keeps candidate text in untrusted evidence and refers to it by index in fixed questions. [History replay](learning.md) checks that separation. |
| A malformed example or transient provider failure consumed the only record of feedback. | [Recording](../../session/review-session.ts) validates and stages before a transactional claim. A single reference survived both failures and succeeded once. A subsequent use was rejected. |
| Revision, holdout and correction coverage was overstated. | The [learning replay](learning.md) now exercises a rejected and a successful exception revision on each path and 14 chronological prefixes. The [impact replay](impact.ts) derives the post-action correction through assessment of the proposal, result, Stop and successful follow-up. |

The [live calibration](prefix-report.md), [decision experiments](decision-report.md) and [coding pilot](coding.md) subsequently exposed model errors beyond the deterministic replay. The [PR intervention trial](authority.md) records a production change and all its attempts.

## Follow-up inspection

A second independent reviewer found two more edge cases after live scoring.

- A delayed tool result could clear a newer turn after Stop. The [delivery handler](../../session/state.ts) now limits the fallback reset to sessions without a prompt. The [packaged replay](hooks.json) preserved the follow-up and its earlier evidence across a stale result. Both artifact-only turns still ran.
- Reviewing a draft appended the changed rules to the end of the question list. The [review helper](../../session/review-session.ts) now uses the same filename order as the live loader. The [refactor exercise](learning.json) checked 39 routing batches with the new parent before the editing rule.

The changes affect receipt of live events and multi-rule review. The calibration runner calls the unchanged event transition directly. The [archive](prefix-archive.ts) pins the new replay source alongside the original ledger. Replays still compare every ordered batch digest and every outcome.

The [independent acceptance audit](independent-acceptance.md) subsequently evaluated each criterion against the updated implementation and recorded trial results. It includes the separate review of malformed edit evidence.
