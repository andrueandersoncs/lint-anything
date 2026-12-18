# Can a rule tree supply the authoring knowledge on its own?

December 18, 2026 · AC 2.1–2.3, 3.2, 3.5

**Freeze before the first coding call.** Use the first draft, with no corrections, on 60 new tasks written by a separate author. No pilot or replication scores enter the comparison. Each family supplies 20 practices across four projects. Label seven additional conversations per practice. The two inputs shared by the authoring arms are the same historical task prompt and the same wire format for the resulting rule, including its event vocabulary and guard grammar. Neither arm sees the future conversations.

- Skill gets the [original reference excerpt](../baseline.md).
- Tree gets only what the current project rules actually disclose through the session engine. No skill, examples from the reference, fallback manual, or second draft. Keep any missed or extraneous guidance.

Use isolated Claude Code 2.1.347 sessions with claude-sonnet-5-5, no tools, no persistence, 45 seconds and $0.12 per draft. Randomize pair order with seed 1847 and balance which arm goes first. Use Gemini Decision 2 with the existing 0.8 thresholds, five seconds per request, and the unchanged pilot judge on all 420 conversations per arm. Invalid drafts and missing scores fail the corresponding cases. One attempt per author, keep failures. Preserve inputs by digest. Never install trial drafts.

The primary outcome is the percentage of required interventions actually delivered (120 per arm). The smallest useful gain is 5 percentage points. Require the lower paired 95% bound above 5 for improvement. For exact conversation outcomes and timely disclosure use a lower bound of −3 points as a regression limit. Allow no additional false interventions. Require the upper bound on extra irrelevant guidance to stay within 2 points. Use 10,000 percentile bootstrap draws of whole matched projects within family, seed 1847. Also compare correctness by family and identify where missed violations stop. Count invalid drafts and unanswered questions. Claims require complete model service. Report duration and cost descriptively. No claims of greater efficiency, universal skill replacement or real-history quality.

## Transfer to other skill tasks

Independently compare three other areas of the previous skill on 12 unseen synthetic requests and 12 silent controls. Same author, two isolated sessions per request, same short answer format and budget. Compare the previous static instructions with guidance from the full active tree, without fallback. Give blinded responses in shuffled order to an independent grader using the original binary rubric. Grade point totals and complete plans, report routing, controls and any misses. This small descriptive check concerns plans, not execution. The cases serve as regression examples once results are opened.
