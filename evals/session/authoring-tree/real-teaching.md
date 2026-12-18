# Learning a rule about presenting other rules

December 18, 2026 · Gemini Decision 2 · Bun 1.4.4 · package 0.12.0

**One standing correction produced a verified rule. Two earlier versions failed verification.** The new rule transferred from an isolated Codex checkout to a separate Claude Code checkout. The first run missed a subsequent dispute. The revised hook reopened the same rule for review.

The [runner](real-teaching.ts) supplied synthetic hook payloads to installed helpers and used Gemini for recognition, scope, matching, optimization and verdicts. The [scripted exercise](feedback.md) supplies the same user exchange. Drafts, alternatives and agent reports were written for this experiment. This exercise measures the learning pipeline and subsequent enforcement. It cannot establish whether an unaided coding agent would write the same draft or whether desktop clients invoked the hooks.

## How a correction became active

An agent proposed checking release notes before publication. The user corrected the omission of a related case where the proposed rule should remain silent. They explicitly requested that example in future rule proposals unless waived. The Codex prompt hook included the earlier exchange, recognized the standing instruction and issued a direct source for verification. Recording it left the rule inactive.

| Stage | Result |
| --- | --- |
| Development | The original criteria and two alternatives failed to classify a compliant example. Of three further alternatives, one passed development. A narrow match for drafting a rule respected the waiver and avoided an uncertain decision on a later greeting. |
| Reserved pair 1 · Database rollbacks | A compliant example naming a schema diagram scored 0.793 for compliance, below 0.8. The helper withheld activation and retained both cases for development. |
| More development | Three new alternatives failed. Two combinations of the prior criteria passed all development cases. |
| Reserved pair 2 · Removing feature flags | The response exempting a flag listing scored 0.955 for compliance but also 0.457 for violation. A pass requires the latter to be at most 0.2. Again the helper withheld activation and retained both cases. |
| Final development and reserved pair 3 · Outage reports | One of three new alternatives passed all prior cases. On the fresh pair the proposed rule correctly distinguished an omitted example from a report exempting status page styling. The helper activated version `0d8e46ec7206beeb` in the fixture. |

## Transfer and a remaining miss

Only the verified Markdown crossed checkouts. With empty memory a proposal to document failed builds received no reminder or revision request. In two fresh sessions with the rule, each received one reminder. Gemini requested a revision for the proposal missing the example and accepted the response including it. Four control prompts reached the matcher and stayed quiet. They covered a greeting, fixing a build, asking how rules work and explicitly waiving examples.

After the warning, the user objected that internal planning notes should also be exempt. The first run suggested no review. The model rated the possibility that the user restricted learning at 0.626, above the 0.2 limit for proceeding. No new source was issued and the active rule stayed unchanged.

The revised hook can ask about a single immediately preceding finding when the restriction is uncertain and the feedback is clear. The [first follow-up](dispute-initial.json) scored 0.790 for amendment, below the unchanged 0.8 threshold. Giving the model the actual warning's rule ID and instruction alongside the preceding exchange yielded 0.927 for a general correction and 0.050 for a restriction. This permitted only a review invitation. A fresh request for a standing exception also led to review. A one-time waiver, a prohibition on review and a request for explanation did not. No follow-up issued a new source or edited the active rule.

## Offline reproduction

From the repository root, run the following commands. Replay checks the model input digests against the [recorded scores](teaching-scores.json), including the failed verification attempts. Identical requests reused results. Gemini reported 46,485 input tokens across 100 requests in the initial exercise. The updated replay including the four additional follow-ups uses 116 requests and 56,600 tokens. Three superseded development requests used 923 more tokens. These include an intermediate formulation that did not explicitly account for other findings. This small synthetic exercise covers parts of AC 3.1–3.3 and 3.5. It estimates neither population accuracy nor historical discovery quality.

```sh
bun run build
bun pm pack --ignore-scripts
bun --no-env-file evals/session/authoring-tree/real-teaching.ts
```
