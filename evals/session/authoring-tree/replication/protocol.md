# Replication plan for rule authoring

December 18, 2026. AC 2.1–2.3, 3.2 and 3.5. Fix the rules and methods before obtaining any author responses. Keep the [12-task pilot](../comparison.md) separate. Use new synthetic inputs only. No exports, no installation and no draft activation.

## Size and independence

The pilot difference in exact outcomes averaged 0.02381 with a between-task standard deviation of 0.14712. The normal approximation for 80% power and a two-sided 5% test gives (2.80 × 0.14712 / 0.02381)² ≈ 299.3 paired tasks. Run exactly **300 new pairs** once, even if results are unfavorable. The calculation assumes independent tasks and pilot-like variance. Shared templates, uncertain pilot variance and different tasks can reduce actual power.

Three independent fixture authors each supply 100 practices in ten thematic groups. One set covers an operation before a final claim, one an operation before another proposed operation, and one requirements on the response itself. Each task gives the author two synthetic past user instructions and reserves seven labeled conversations. The groups are for measuring sensitivity to correlated cases. A whole task is the smallest sampling unit. No pooling of the pilot, treating event prefixes as independent, early success stop, dropping failed drafts, or changing prompts after scoring.

## Frozen comparison

Use the exact [pilot author and judge scripts](../protocol.md) from 45dd89b. Use Claude Code 2.1.347 with claude-sonnet-5-5 for both drafts in separate tool-free sessions. One attempt per draft with the 45 s and $0.12 limits. Alternate which arm goes first within each group. No access to labels or future conversations. Skill sees the baseline. Tree sees the reduced reference and only guidance emitted for this request by the frozen rules. Use gemini-decision-2 at 0.8 for routing and scoring. Use the same per-request five-second timeout. Reuse identical model answers within each group.

Two clarifications from independent review before the first call apply to this run. The routing helper now records timeouts and missing scores as unanswered instead of aborting. The engine sees an unavailable decision and the author receives only any remaining guidance. Keep both drafts and report the gap. For false interventions check both the number of nonviolating traces with any block and the total number of wrong blocks, including premature blocks on traces with an eventual violation.

Run groups independently with up to three groups in each stage at once. Each group uses the pilot's two author workers and four judging workers. Retain the first saved answer, including invalid outputs and unanswered judgments. Pause to check availability when a new group exceeds one failed host call or 1% unanswered judging questions. Resume with the same records and keep all recorded failures. Report incomplete pairs and requests. Do not claim superiority if infrastructure gaps compromise the comparison. Checksum the inputs before the first model call.

## Inference and decision

The primary outcome is the fraction per task of seven traces with the correct prompt disclosure, final verdict and intervention, without premature blocking. An invalid draft or missing judgment cannot count as a success. Report the difference in percentage points, tree minus skill. Also count irrelevant disclosures at any step, unnecessary interventions, detection of required violations, timely guidance, and valid drafts. Never select another endpoint after observing results.

Use 10,000 paired percentile bootstrap draws with seed 23047 for a 95% interval. Repeat with whole thematic groups resampled within each of the three task types. Report both intervals and descriptive results by task type. Require both lower bounds above zero, no increase in irrelevant disclosures or false interventions and no infrastructure gaps before claiming better authoring. Treat secondary outcomes as descriptive. Scope conclusions to these synthetic families, model versions, and the first draft. This does not measure real-history discovery, desktop delivery or the accuracy of a complete learning workflow.

## Interruption recovery

Normal exits save completed group checkpoints in `data/<group>`. On a forced shutdown, check `evals/session/.authoring-<group>-<stage>-*` before resuming. Once all processes have exited, preserve the complete JSON files from that stage. For authors these are routing and authors. For judging these are judge and results. Disregard partial writes. Compare with any existing files for that group, keep every original record and never replace a recorded response with a different one. Move the recovered checkpoints to the group directory and archive the interrupted work directory outside the checkout before resuming. Disclose any calls whose output could not be recovered.
