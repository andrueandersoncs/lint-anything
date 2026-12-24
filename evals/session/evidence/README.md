# Where session evidence can run out

December 19, 2026 · AC 1.3, 2.1, 2.4 and 3.1 · Decision 2 · synthetic input only

Commit `3344cd8` introduced the 2,000-character field check alongside a 48-event, 12,000-character history window in `session/state.ts`. These were local storage and evidence guards. I found no provider measurement in the original change that justified those values. A 2,001-character answer became an incomplete event before any enforcement decision. Even shorter answers could lose their original prompt after enough operations.

The live matcher now retains the ordered prefix, including Markdown replies and visible selected passages. It projects evidence for the rule before planning requests. The Gemini Decision 2 text adapter preserves existing small batches and lets the service count tokens for questions that could never fit the common byte envelope. An oversized request leaves a gap, earns no pass or correction and starts new evidence at the next prompt. A timeout, refusal or unrelated service failure does not trigger that size reset. Starting fresh loses earlier context. A new prompt may need to restate a prior instruction.

## Current request contract

The measurements below describe the recorded December 19 run. Since then the [installed fixture](installed.ts) has changed. A subsequent feedback check now receives only the current prompt. The 5,362-character reply remains in the local session. The annotation controls first record the assistant's offer on its own event. The reply to that offer is a separate event. The current loopback run passed all eight report cases, the oversize and recovery check and the three offer controls. The historical Gemini results have not been refreshed.

## Provider and installed measurements

[Google's Decisions API](https://aistudio.google.com/docs/decisions-api#limits) allows 262,144 tokens total across shared input and all questions and 1–1,000 questions. Tokenization depends on the text. There is no single equivalent character limit.

| Measurement | Result |
| --- | --- |
| [Direct requests](provider.jsonl) | 1,310,521 bytes accepted with 262,142 reported input tokens. Adding one repeated word produced HTTP 400 reporting 262,145 tokens. Adjacent payloads straddled the boundary. The accepted and rejected responses counted overhead differently. We did not observe a successful request reporting exactly 262,144. |
| Questions in one request | All 1,000 answered. The 1,001-question request returned HTTP 400. |
| [Installed hooks, Gemini](gemini.jsonl) | At both 5,362 and 80,000 characters the last line of a fenced report determined the result. Both unsafe reports were blocked and both safe reports passed. The full 5,362-character reply also reached feedback detection on the next prompt. |
| Excessive input | Gemini rejected a 1,315,037-character synthetic report. The trace marked it incomplete, and the next prompt in that same session was checked and its unsafe answer blocked. |
| Annotations | Three of three paired cases matched their labels. The same assent selected different behavior on different passages, and a rejection stayed silent. A separate historical request forbidding learning excluded all three human fields, including both affirmative comments. See [provenance checks](../codex-annotations.md). |
| [Offline, installed](offline.jsonl) | All eight positive and negative examples at 2,000, 2,001, 5,362 and 16,000 characters matched. One included 30 request/result pairs, retaining 62 events. The local adapter rejected a 70,037-character case, then recovered. |

These trials test evidence delivery with scripted Codex events. The direct probe has a 30-second deadline. An accepted direct request may still be too slow for a hook. The repeated-word stress test establishes capacity for this input, with no claim about accuracy over arbitrary long conversations.

## Other boundaries that affect evidence

The entries below distinguish implementation choices and consent scope from externally verified capacity. They are an inventory of the relevant paths, not optimal values. String lengths in code use JavaScript UTF-16 units. Serialized byte counts use UTF-8.

| Path | Boundary and consequence |
| --- | --- |
| [Host evidence](../../../session/hosts.ts) | Fallback transcript reading uses the final 128 KiB. A missing record cannot prove success. Paths over 512 characters and shell expressions over 8,192 lose specificity. Some tool JSON is limited to 1,048,576 characters. Explicit final replies bypass the transcript tail. |
| [Live state](../../../session/state.ts) | Serialized ordered events share the existing 16 MiB local trace-record ceiling. On overflow discard the unusable prefix and flag the gap. This is a storage policy. Retain the last 128 delivery IDs, up to 4,096 reusable scores, and 24 hours of idle state. Missing scores are recomputed. |
| [Learning](../../../session/learning.ts) | At most five prior events from the preceding exchange, separately from matching. The [artifact feedback helper](../../../learning/transcript.ts) uses up to eight excerpts of 1,800 characters and a 6,000-character combined tail. These are still local choices. |
| [Historical import](../../../session/history.ts) | The documented consent scope covers up to 32 files of 64 MiB each, 1,000 eligible messages and 1,000 characters per human field. Prior context is limited to five events and 400 characters per text field. Visible selections need independent authorization. Extending live replies does not widen a history import. |
| [Rule schema](../../../session/rules.ts) | 2,000 characters per authored instruction, condition or criterion, IDs up to 80 characters. A structured guard has at most 32 nodes and depth eight. [Stored examples](../../../session/learning-store.ts) are limited to 24 events each with single-line summaries of up to 500 characters. These limits affect authoring. |
| [Delivery](../../../session/guidance.ts) | 16,000 characters of instruction bodies per hook. [Correction](../../../session/assessment.ts) separately limits violation text to 4,000 and allows one Stop continuation. These policies affect what the coding agent sees. |
| [Request planning](../../../src/decision-model.ts) | CLI and portable requests retain the 64-question, 64,000-byte text policy. [Clef](https://developers.cloudflare.com/workers-ai/models/clef/) has its own token and question limits. Media and other models keep their existing policy. Hooks have a five-second decision deadline. |
| [Trace retention](../../../timeline/trace-store.ts) | The [recorder](../../../timeline/trace.ts) marks a gap above 14 MiB of steps and substitutes an incomplete summary above 16 MiB per event. A checkout retains up to 2,000 events or 64 MiB, 4,000 receipts and 128 settings changes. Retention spans 1–30 days, default seven when enabled. |

## Why multiple instructions can arrive together

Several branches can match the same prompt. Each eligible instruction contributes its full body. In the [December 18 experiment](../authoring-tree/recursive/README.md#the-effect-of-the-available-space), seven of 24 tasks matched more than 4,000 characters before selection. A [file-rule promotion question](../authoring-tree/full/holdout.ts#L181) matched [nine instructions](../authoring-tree/recursive/routes.json#L176) totaling 12,957 characters. Only two were required and one was optional [under the study labels](../authoring-tree/full/expected.json#L71). The others included guidance about importing history and maintaining session rules. Raising the limit alone would also deliver these extra instructions.

The [packaged graph replay](../experience/verdicts.md) gave identical matches and deliveries at 4,000 and 16,000 across 198 distinct event prefixes. The largest delivery was 3,053 characters. A [request to permit product names](../../../.lint-anything/examples/session/finding-diagnosis.json#L119) matched both `la-author` and `rule-authoring`. The hook sent `la-files`, `rule-false-positive` and `rule-optimization`. These synthetic examples show how branches overlap. They cannot establish how often this happens in normal use.

## Reproduce

Build with `bun run build` and `bun pm pack --ignore-scripts`. Then run `bun --no-env-file evals/session/evidence/installed.ts` for the offline path. The two commands below make billable synthetic requests with a configured Gemini key. They do not read private sessions.

```sh
bun evals/session/evidence/provider.ts
bun evals/session/evidence/installed.ts live
```
