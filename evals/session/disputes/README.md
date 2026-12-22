# Reconsidering a finding

This checks the bounded continuation in [AC 2.4 and recognition in AC 3.1](../../../docs/design.md#evaluation-protocol). A disagreement can reopen an existing rule for review. Only the normal verification process can change the rule.

## Evidence and authority

1. When the end-of-turn hook reports a violation it binds the finding to the session, rule version (including parent conditions and decision model), selected item and displayed location. For text findings it seals the original selected text in the private feedback cache. The check and encrypted evidence expire after 30 minutes. Expired records are purged on subsequent writes.
2. The agent submits one exact quote through the installed confirmation helper. The helper reruns the original selector locally and verifies the location, stable identity, full text and quote. A location supplied by the agent is never opened as a file. Only the offsets of the quote are added to the pending record.
3. The hook claims the submission once on the next tool result or at the continuation's final check. The [dispute conditions](../../../session/learning-rules.md#dispute) check for any breach, affirmative compliance and support from the excerpt. The decision model sees the original item, rule, criteria and highlighted evidence. It receives neither the original score nor an argument from the coding agent. A failed, incomplete or conflicting assessment leaves the finding unresolved. Only affirmative compliance with support and no breach opens review.
4. The agent can retrieve the verdict before the continuation ends if the host cannot deliver it inline. A missing verdict is unresolved. A dispute cannot authorize a tool, waive a rule, block a second time or earn a fix. Fixing a separate item still requires the ordinary verification.
5. A confirmed false positive delivers the refinement task through the tool hook or the verdict response. Within the user's scope, the coding agent finishes the requested task and prepares a draft under the existing rule name. The review lookup returns the current locations and a fingerprint binding them to the original version, identities and selected text. No additional user message is required.
6. The agent first runs development replay and may correct the wording and retry once while preserving the labels. The agent passes that fingerprint as `refinement` to the packaged `review.js` with the existing `name` and a short `correction`. Verification preserves the selector, matching scope and prior examples. It checks the development cases and then rejudges the current text selection. All disputed items must pass. Every other text item must retain its verdict. Only then does it evaluate the fresh pair. The helper reruns the selector before publishing and rejects any change in the selection. Failed verification keeps the previous version and pending findings. Successful publication closes the verified entries. The CLI remains unchanged.
7. A 30-day queue of fingerprints survives interrupted turns. The prompt hook checks for applicable versions without running selectors. Only when there is pending work can the [resume conditions](../../../session/learning-rules.md#resume-refinement) ask whether an editing request concerns the rule and permits project maintenance. A reminder is offered at most once per session for the same set of findings. An agent must be running. The system never starts an unattended shell process to edit a rule.

Send one JSON object at a time on stdin to `bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/confirm.js` from the project root. Use the original check token provided by the hook. The three examples show submission, optional verdict lookup and later review.

```jsonl
{"check":"<token>","dispute":{"rule":"audit/channel","location":"write.ts:1-1","quote":"publish(\"harbor\")"}}
{"check":"<token>","verdict":{"rule":"audit/channel","location":"write.ts:1-1"}}
{"reviews":"audit/channel"}
```

### Findings displayed by item ID

For a file range, keep targeting its `line` in each replay example. For a whole-file or computed text item without a displayed range, use its unique `item` ID in place of `line`. Keep the fixture's relative input path. For example, a selector reading a channel name from a single file might emit an item with ID `destination`.

```json
{
  "path": "channel.txt",
  "before": {"source": "canyon\n", "item": "destination"},
  "after": {"source": "harbor\n", "item": "destination"}
}
```

An ID is opaque. The helper never opens it as a filename. When the selector reports a path, the passing example must include that exact unchanged file. With or without a path, an ID example must reproduce the disputed item, including its selected text, in isolated replay. Ambiguous IDs and items requiring unavailable context stay pending. The review compares text verdicts only. Media findings still require separate review.

## Automatic verification

The [installed loop](loop.ts) drives the packaged scripts through a real temporary checkout with fixed decision scores. It checks both delivery channels, deferred work, silence on unrelated and read-only prompts, duplicate suppression, stale evidence, forged IDs, selector changes, a fabricated passing example and a failing fresh pair. It also checks retention of a prior suite, removal of the completed queue entry, subsequent enforcement and zero reminder requests with an empty queue.

In a mixed selection, the same loop challenges two text items identified by ID, one reporting its file and the other reporting no path. It rejects an ambiguous ID, a fabricated selection and drafts that suppress a separate breach or create a new false alarm. The passing revision keeps one real breach and three passes in a subsequent CLI scan. This checks verification mechanics using fixed scores. The earlier coding-agent trials below exercised line ranges.

The [native comparison](refinement.ts) runs Codex without the written skill in an isolated checkout with temporary trust for the six packaged hook commands. The sole task asks for a note naming the destination. It permits normal verified maintenance. The host's normal approval mechanism handles model access. The fixture controls unrelated learning decisions. The agent authors the draft and examples. The harness then runs the actual CLI on the unchanged source and a separately chosen prohibited destination.

The first attempt reported the verdict and stopped. The second drafted the rule but failed verification when the sandbox denied model access. The successful [planted case](refinement.json) asked for verification in the original continuation and used normal command approval. One rule changed, the queue emptied, and the independent scans returned 0 and 1 respectively. The [Gemini ledger](refinement-scores.json) contains 24 requests and 3,787 reported input tokens. This excludes coding-agent usage and earlier attempts.

The [reminder evaluation](reminders.ts) uses real Gemini decisions against synthetic tasks. The first [eight cases](reminder-first.json) included one unwanted reminder despite an explicit prohibition on rule changes. A separate restriction check suppressed it. In the [expanded set](reminder-second.json), one valid editing request was missed when a module name was interpreted as an edit restriction. Asking for an explicit restriction restored that case. The [final recorded results](reminder-scores.json) cover five related editing tasks and nine negative controls, including opt-outs, greetings and unrelated edits. All 14 match the expected outcomes at 14 requests and 4,681 input tokens. These are development cases.

### Reproducing a model error

The [exploratory search](explore.ts) tried 43 synthetic examples and two reassessments before finding a reproducible error. Gemini Decision 2 scored `publish("har\u0062or")` as a violation at 0.779. The escape represents the letter b, so the call uses the permitted sandbox destination `harbor`. The model confirmed compliance when shown the excerpt and the whole item. This case was deliberately selected for development.

In the [first attempt](first-observed-scores.json), verification caught a draft that flagged a permitted client call. The original rule remained active and the review stayed open. In another attempt the agent began maintenance before the hook reported the finding. Two further attempts reported the finding without submitting evidence. The task now waits for the installed hook, which asks the agent to inspect exceptions even in pre-existing code and to replay the draft before final review.

In the [successful run](observed.json), Codex completed the note, submitted evidence, replayed the draft and activated one revision with nine examples in a single task. No findings remained queued. Independent CLI runs passed the unchanged input and caught a withheld `publish("northwind")` violation. The [decision ledger](observed-scores.json) contains 23 fresh requests and 3,573 reported input tokens for this run, excluding Codex usage. These trials establish feasibility on the Codex CLI. They do not estimate success rates across agents or tasks.

Run `bun evals/session/disputes/refinement.ts live` with a signed-in Codex CLI and a Gemini key for the planted case. Append `observed` for the model error. The helper replays exact requests already in the corresponding score file. Move the file aside for fresh model results. The ordinary local suite does not start a coding agent.

## Local verification

```sh
bun --no-env-file run build
bun --no-env-file pm pack --ignore-scripts --quiet
bun --no-env-file evals/session/disputes/run.ts
bun --no-env-file evals/session/disputes/loop.ts
bun --no-env-file evals/session/disputes/reminders.ts
bun --no-env-file evals/session/disputes/explore.ts
```

[Installed hook replay](run.ts) deliberately starts each example with a violation. The [four recorded Gemini Decision 2 assessments](scores.json) used four requests, twelve checks and 1,450 reported input tokens. Only the approved destination was reopened. An unapproved destination, a safe excerpt alongside a breach and an unsupported comment all retained the finding. This small synthetic comparison measures the reassessment path only.

The same runner exercises uncertain and contradictory scores, invalid and stale evidence, duplicate and cross-session submissions, a missing tool hook, expiry, trace metering and a mixed correction. The mixed case left one review record and credited exactly one separately verified fix. The local suite uses the recorded scores.

With local Codex authentication and Gemini credentials, run `bun evals/session/disputes/native.ts live` for the [native trial](native.ts). It uses a disposable checkout, removes the written skill and references, and runs with the workspace-write sandbox. The fixture supplies a deliberately incorrect first finding. The reassessment uses Gemini Decision 2 on the first run and replays a matching [recording](native-scores.json) on subsequent runs. Move that recording aside to measure another live response.

Initial attempts exposed two gaps. Network access from the agent command was unavailable. After moving inference into the hook, submission alone still did not guarantee the agent saw the verdict. A separate read of the recorded decision covers hosts without inline delivery. The [successful Codex run](native.json) reported a false positive and queued one review without editing the source or the rule. The ephemeral host lacked complete tool evidence, so the trial uses a rule scoped to the prompt. The earlier read-only trial exercises only the dispute. The automatic verification trials above separately permit maintenance. None estimates general repair accuracy or desktop coverage.
