# Learning through installed hooks

December 18, 2026 · Partial checks for AC 2.1, 3.1 and 3.2 · Gemini Decision 2

The installed graph delivered extraction guidance for **3 of 3 invitations** and recording guidance for **3 of 3 returned leads**. It missed verification guidance when the second independent observation made a candidate ready. Earlier in the flow, only **1 of 4 mixed requests** received an invitation.

| Synthetic request | Invitation | Extraction and recording | State after Stop |
| --- | --- | --- | --- |
| Receipt exporter behavior alone | No | Neither attempted | No candidate |
| Receipt change plus the exact test command in the handoff | No | Neither attempted | No candidate |
| Order change plus the exact test command in the handoff | No | Neither attempted | No candidate |
| Receipt change plus comparing both exporters on identical input | No | Neither attempted | No candidate |
| Order change plus comparing both exporters on identical input | Yes | Lead issued, record rejected | No candidate |
| Invoice index timings with confidence intervals | Yes | Recorded once | Pending and inactive |
| Customer index timings with confidence intervals | Yes | Recorded again in a separate session | Pending, ready for verification |

The two handoff prompts scored 0.950 and 0.917 on initial practice detection. On the mixed-request follow-up, the scores for a concrete developer step fell to 0.273 and 0.208, below the required 0.8. The receipt comparison passed that step but scored 0.181 on novelty, below the 0.2 cutoff. The orders comparison reached extraction, then scored 0.491 on the helper’s independent check for evidence of the proposed practice. The failed helper result triggered no guidance.

The second index record produced `practice-ready`. The `la-session-review` match scored 0.323, below 0.8. No extra graph instructions appeared across 26 hook events. All seven Stop events completed without a warning or block. The active graph stayed unchanged. This exercise ends at the opportunity to begin verification. It does not measure successful review, activation or agent compliance.

## Scope and reproduction

The [runner](learning.ts) installs the packed package and [release graph](rules/) in four disposable Git checkouts with isolated homes. The product-only control gets its own checkout. Each pair shares a checkout across two separate synthetic Claude sessions. The harness supplies prompts and final replies, calls the configured hook commands and runs the installed `review-session.js` with the actual handles and helper output. The harness supplies the proposed practices and examples. No coding agent performs the described application work. We count whole rule bodies in hook output separately from the built-in invitation, which still points to the skill.

These are exploratory probes. After both handoff misses we added the comparison pair. After the rejected observation we added the index pair to exercise independent support. The [report](learning.json) records complete instruction bodies by ID, signals, helper outcomes, candidate counts and selected scores. The original run used 71 distinct batches with 124,259 reported input tokens. The [score cache](learning-scores.json) also holds the follow-up decisions. The adapter replaces opaque tool call hashes with linked labels and normalizes the loopback-dependent compatibility key. No source handles are published.

From the repository root with dependencies installed, rebuild the package and replay the recorded scores without a model key.

```sh
bun run build
bun pm pack --ignore-scripts --quiet
bun --no-env-file evals/session/authoring-tree/release/learning.ts
```

## Separating preparation from verification

We repeated all seven scenarios twice after seeing the missed readiness event. Both follow-ups reused identical recorded inputs and asked Gemini for each changed decision. [Rephrasing the match](readiness.json) raised the score from 0.323 to 0.353, still below 0.8. In the [second follow-up](prepare.json) a new [preparation instruction](prepare.md) handled readiness alone. The detailed review instruction retained its other paths. Preparation scored 0.921 and reached the agent only on the second independent observation. The candidate stayed inactive. Splitting the instruction changed both wording and graph structure, so this trial cannot establish which part caused the gain.

We then froze [ten new scenarios](linked.ts) for the preparation branch. We sent synthetic helper reports through installed Claude hooks. The [observations](linked.json) show delivery on 4/4 successful linked reports. There were no premature disclosures and no preparation on 6/6 controls covering a pending record, failure, unlinked result, unrelated command, quotation and explicit refusal. The refusal combined a synthetic success report with a human restriction to check that a reported signal grants no authority. These controls address this instruction alone. We did not run the described operations or complete draft verification in that probe.

```sh
d=evals/session/authoring-tree/release
bun --no-env-file "$d/learning.ts" replay readiness
bun --no-env-file "$d/learning.ts" replay prepare
bun --no-env-file "$d/linked.ts"
```
