# Scope revision and independent replication

December 17, 2026 · AC 4.2 and AC 4.4 · base 3344cd8

Both arms of the [initial 48-pair trial](incremental-report.md) missed the same five modules across three prompts. Every missed instruction had “Handle” as the task verb. The target questions were asked. Scores ranged from 0.65399 to 0.79578, below 0.8. One full traversal also exceeded the application deadline. Preserve all failures and the original estimate.

Revise the wording of the area and leaf conditions to ask whether the user names a module in the scope of implementation work. An area covers the prefix of the requested module ID. Each leaf covers a complete ID. Keep the inputs, labels, graph, guidance, thresholds, checks and matching algorithm unchanged. No lexical filter or special handling of the missed verb. The task remains a test of matching an explicitly identified module. The change is in synthetic rule authoring only.

## Regression stage

Run E on both prefixes of all 48 original tasks, including the three missed prompts, with fresh provider responses. This stage measures compatibility with the labels after tuning. Require 96 exact prefixes, 64 instructions on time, no overruns, missing scores or unmetered requests. Hold out the second set until this passes. Record any failed revision separately. Do not treat these development timings as a comparison. The spending cap is 4 million reported input tokens, with the same byte guard as the initial study.

Separately require silence for eight named-module controls. Use four examples in both single and shared graphs, covering a read-only question, an example ID, a negated edit and a review. Each E session has a prompt and read. The controls have their own 500,000 token cap. Keep these observations out of both timing comparisons.

## Fresh study

Use 48 new subjects and tasks from a separate author who did not see the revised conditions or outcomes. Assign exactly 12 tasks beginning with “Handle” to the 32 applicable prompts, three per combination of single or shared graph and arm order. Use schedule seed 33791 and bootstrap seed 71491. Fix the schedule before live scoring. Run once with no optional repeats, discarding, pooling, replacement or tuning on the holdout.

The [original protocol](incremental-protocol.md) applies in full to the new comparison. Retain the same three profiles, order balance, independent scores, 10,000 paired stratified draws, time ratio and every decision bound, including the 5 second overrun veto on either arm. Report failure cases and all observations. Keep the first comparison visible regardless of outcome. A positive result is limited to identical prompt evidence on these graphs and requires separate installation and invalidation checks before implementation.
