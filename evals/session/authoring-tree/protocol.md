# Can the tree improve the rules an agent writes?

December 18, 2026. This paired pilot measures draft quality on synthetic evidence, within the scope of AC 2.1–2.3, 3.2 and 3.5. The prior experiment judged descriptions. Here the resulting Markdown runs against new sessions.

## Frozen plan

An independent author wrote 12 tasks with two synthetic historical observations apiece and seven separately labeled traces per task (SHA-256 of holdout.ts is c0e5d16ddfc61ad97d2e09b59bdb2e182e5dbb8fb0229acc4147b91782d4810f). The rule author receives only the task prompt. No labels, test traces or filesystem access. Use one isolated Claude Code 2.1.347 call per arm and task with claude-sonnet-5-5, no tools or persistence, 45 seconds and $0.12 per call. Alternate order within pairs. Retain the first response including invalid drafts. No retries or post-hoc edits. Convert structured rule fields to Markdown identically in each arm.

* Skill uses the original draft and verification instructions from the session reference at 481e4ab, including its advice about missing prerequisites.
* Tree uses the same mechanical reference with the migrated coaching removed, plus only guidance actually returned on the task prompt by the ordinary session assessment. Keep the parent and all sibling interactions. No static replacement on a miss. No second authoring chance.

Both arms receive the same event vocabulary and output contract. Use Gemini Decision 2 at the production 0.8 thresholds for both guidance and judging. Freeze the tree before opening the evaluation prompts. Use separate development cases to tune the tree. A change after seeing the test results requires a new holdout to support a new improvement claim.

For each draft run the real assessment on each successive event of each unseen trace. Five seconds per unique judging request, four concurrent traces. Share identical model inputs across arms. A trace succeeds only if prompt disclosure, final verdict and required intervention all agree with the labels, without premature blocking. Missing results and invalid drafts fail. Compare the fraction of exact traces per task, then average tree minus skill over the 12 pairs. Resample whole pairs 10,000 times with seed 23047 for a percentile 95% interval. Report prompt recall, false guidance, unnecessary interventions, misses, passes, provider gaps and usage separately. A positive lower bound and no added false guidance or false interventions are required to claim improvement. With only 12 independent tasks, an inconclusive estimate remains plausible. The study does not measure discovery, long-term retention, native host dispatch or real private conversation quality.

The separate decision to use hand-authored rules in lint-anything itself requires checking saved passing and violating examples, fresh contrasts, silence on unrelated requests and actual delivery. No implicit installation in other repositories. Keep existing permissions, evidence requirements, verification helpers and default CLI behavior.
