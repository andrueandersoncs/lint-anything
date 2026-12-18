# Assigning a check to the developer

December 17, 2026. The [first comparison](feature-holdout.md) found no unwanted reviews, but two previously detected methods lost review because the answer to a negative product-only question was uncertain. Those examples and all 94 other cases from that comparison are now development evidence. Measure requests for review under [AC 3.1](../../docs/design.md#phase-4). Give no credit for extracting or activating a rule.

## Revision

Keep the first nine questions, whole-message restriction check, 0.8 positive and 0.2 negative thresholds. Ask at most one follow-up batch. All judgments see the complete screened human request.

- For a strong method signal and a possible product requirement, keep the positive developer-step requirement and the veto for a confident product-only answer. When the latter is uncertain, require explicit assignment of verification to the developer.
- For a possible but uncertain method inside a product request, require strong evidence of both a concrete test case or procedure and an assignment to the developer. A confident exclusion prevents this path.
- For a possible correction with prior context, uncertain exclusion, some feedback and correction evidence, and an uncertain method outside product requirements, require both an explicit step for the assistant and a concrete developer method. Keep the prior follow-up for strong corrections. All new routes can earn only draft review.

Two additional development pilots informed the revision. The [actor pilot](mixed-actor-pilot.json) compared a direct verification question and the old assistant question alongside the first two developer questions. The [case pilot](mixed-check-pilot.json) tested the distinction between specifying a concrete test and assigning verification to the developer. Both use the [pilot runner](mixed-pilot.ts). Exclude all pilot observations from the paired comparison.

## Paired evaluation

Freeze session/learning.ts SHA-256 `6d7a4c2b71b0e952d2a9b2197a14f23f2a72d990d9ed68ebc98beba0ad28f87c` against [the prior detector](mixed-protocol.md) `e95fab1201fb58821f25d7421f7ecf3fe04e386504e4d289a7498777b68537de`. The baseline adapter asks only the previous production questions, abstaining on the newly introduced checks. Use [the runner](live-discovery.ts) and the [original settings](live-discovery-protocol.md) for Gemini Decision 2, paired isolated sessions with independent provider calls, five seconds per arm, four concurrent fields and 5,000 whole-family bootstrap draws.

Combine all 300 earlier cases for development. Require recovery of both regressions, retention of the four original fixes, no previously detected positives lost, and no unwanted reviews on 182 controls. Report all misses. Reserve up to 670,000 input tokens for this comparison and 250,000 for a new independently written holdout with separately frozen criteria. The two pilots consumed 69,525 tokens. Total budget is one million tokens. Preserve all ledgers and replay prior provider input digests and review outcomes.
