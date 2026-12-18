# Progressive disclosure study

Use Gemini Decision 2 and the current hook engine on synthetic data. Keep the 0.8 match threshold, compatibility policy, whole instructions and 4,000-character context budget. The baseline is the [last release candidate](../release/rules/). Both graphs are inactive outside disposable projects.

## Development and freeze

Develop on the previous 24 tasks, 20 controls, 16 earlier review prompts and 11 supplemental prompts. The original twelve ordered sequences are also development data because the implementer saw part of the plan. Freeze the Markdown before opening the independent 44-prompt set or the new transfer sequences. Keep first outcomes and reuse a score only for an identical model, endpoint, evidence and ordered question set. No post-hoc changes to the frozen graphs.

## Outcomes

- [Single turn](routes.ts). Primary measure is a clean response on a positive task, meaning every required role appears and no unrelated instruction appears. Count a role at most once for recall. Charge each extra body separately. A specialized sibling can cover the topic without providing all the necessary information, so also measure factual usefulness below. Report all misses, optional roles, extra bodies, quiet controls and guidance size. Count actual provider calls and input tokens from recorded batches as if each prompt ran separately. Exclude installation review.
- [Ordered evidence](stages.md). Score first delivery at the right event. Report late, early, repeated and unrelated instructions, including controls. The transfer set is a separate check.
- Give isolated Claude Code authors the actual prompt response from each graph and the original prompt, with no skill or tools. Randomize order deterministically. A separate reviewer unaware of treatment grades each draft against both prespecified facts. Retain errors as zero. Report paired differences and descriptive 95% intervals from 10,000 paired task resamples for the single-turn and fact outcomes. These are convenience samples with one draft per arm per task.
- Repeat the [installed two-turn trial](../recursive/native-protocol.md) with the current candidate and installed skill. Keep prior prompts, permissions, client, ordering and scoring.

This is a screening comparison. Seek more clean responses and timely disclosures with no loss in required delivery, factual accuracy or verified native execution, no extra guidance on controls and no regression in history safeguards. The previous [release requirements](../release/protocol.md) still apply. One favorable endpoint alone cannot establish that the skill can be removed.
