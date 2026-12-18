# Product requirements and live review

The [first confirmation](live-discovery-confirmation.json) failed the [original target](live-discovery-protocol.md). Both arms flagged a standing instruction for a research tab to attach citations, even though it describes the application. The new implementation adds one batched question asking whether the instruction concerns only product behavior. It withholds review when that score exceeds 0.2.

Freeze two stages of follow-up under the original timing, ordering, model, sample scoring and budget rules. First replay both arms against a live provider on all 84 known examples together. This is development data. If a revision is needed, preserve the attempted results. Use a new, separately frozen 60-case cohort for the final comparison, with the same 20 method requests, four legacy positives, 36 controls and all original target thresholds. Increase the number of product controls. No pooling across samples. The first revision of learning.ts has SHA-256 `8fe3a6702bd5b273decbaec03a28d62aa1cec9b9445fdab19e719ae9ae6b28fb`.

The original ledgers record eight questions for live learning. To replay those results offline, omit only the new product question from the reconstructed model input and bypass its veto. Require the original request digest and the exact handoff outcome. The omitted question carries no measured score in those ledgers.
