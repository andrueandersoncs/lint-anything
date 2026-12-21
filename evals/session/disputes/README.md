# Reconsidering a finding

This checks the bounded continuation in [AC 2.4 and recognition in AC 3.1](../../../docs/design.md#evaluation-protocol). A disagreement can reopen an existing rule for review. Only the normal verification process can change the rule.

## Evidence and authority

1. When the end-of-turn hook reports a violation it binds the finding to the session, rule version (including parent conditions and decision model), selected item and displayed location. For text findings it seals the original selected text in the private feedback cache. The check and encrypted evidence expire after 30 minutes. Expired records are purged on subsequent writes.
2. The agent submits one exact quote through the installed confirmation helper. The helper reruns the original selector locally and verifies the location, stable identity, full text and quote. A location supplied by the agent is never opened as a file. Only the offsets of the quote are added to the pending record.
3. The hook claims the submission once on the next tool result or at the continuation's final check. The [dispute conditions](../../../session/learning-rules.md#dispute) check for any breach, affirmative compliance and support from the excerpt. The decision model sees the original item, rule, criteria and highlighted evidence. It receives neither the original score nor an argument from the coding agent. A failed, incomplete or conflicting assessment leaves the finding unresolved. Only affirmative compliance with support and no breach opens review.
4. The agent can retrieve the verdict before the continuation ends if the host cannot deliver it inline. A missing verdict is unresolved. A dispute cannot authorize a tool, waive a rule, block a second time or earn a fix. Fixing a separate item still requires the ordinary verification.
5. A confirmed false positive leaves a deduplicated record of fingerprints for 30 days. During authorized maintenance the agent can recover locations still produced by the same rule and selector. Check the original case, preserve a nearby genuine violation and verify a fresh pair before changing the rule. A new check still enforces the active version.

Send one JSON object at a time on stdin to `bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/confirm.js` from the project root. Use the original check token provided by the hook. The three examples show submission, optional verdict lookup and later review.

```jsonl
{"check":"<token>","dispute":{"rule":"audit/channel","location":"write.ts:1-1","quote":"publish(\"harbor\")"}}
{"check":"<token>","verdict":{"rule":"audit/channel","location":"write.ts:1-1"}}
{"reviews":"audit/channel"}
```

## Local verification

```sh
bun --no-env-file run build
bun --no-env-file pm pack --ignore-scripts --quiet
bun --no-env-file evals/session/disputes/run.ts
```

[Installed hook replay](run.ts) deliberately starts each example with a violation. The [four recorded Gemini Decision 2 assessments](scores.json) used four requests, twelve checks and 1,450 reported input tokens. Only the approved destination was reopened. An unapproved destination, a safe excerpt alongside a breach and an unsupported comment all retained the finding. This small synthetic comparison measures the reassessment path only.

The same runner exercises uncertain and contradictory scores, invalid and stale evidence, duplicate and cross-session submissions, a missing tool hook, expiry, trace metering and a mixed correction. The mixed case left one review record and credited exactly one separately verified fix. The local suite uses the recorded scores.

With local Codex authentication and Gemini credentials, run `bun evals/session/disputes/native.ts live` for the [native trial](native.ts). It uses a disposable checkout, removes the written skill and references, and runs with the workspace-write sandbox. The fixture supplies a deliberately incorrect first finding. The reassessment uses Gemini Decision 2 on the first run and replays a matching [recording](native-scores.json) on subsequent runs. Move that recording aside to measure another live response.

Initial attempts exposed two gaps. Network access from the agent command was unavailable. After moving inference into the hook, submission alone still did not guarantee the agent saw the verdict. A separate read of the recorded decision covers hosts without inline delivery. The [successful Codex run](native.json) reported a false positive and queued one review without editing the source or the rule. The ephemeral host lacked complete tool evidence, so the trial uses a rule scoped to the prompt. This trial does not establish desktop coverage, general false-positive rates or automatic repair of a rule.
