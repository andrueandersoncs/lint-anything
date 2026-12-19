# Codex comments, file requests and clarification answers in live prompts

## December 19 · Preserve the target of feedback

AC 1.3, 2.1, 3.1 and 5.1–5.2 · Bun 1.4.4 · package 0.12.0 · isolated installed scripts with loopback decisions

The current hook keeps each visible assistant selection next to its human comment. The human text stays separate. Agent-written instructions inside a selection cannot supply standing authority. When the model flags a standing instruction on a paired message, the live learner checks the human words alone before allowing immediate verification.

The [installed annotation exercise](codex-annotations.ts) repeated the 24 provider requests and 22 invalid-turn checks below. The three valid annotated prompts also carried structured selections in matching, session learning and file learning. Changing source identifiers alone generated zero new decisions.

The [learning exercise](annotation-learning.ts) followed one 2,325-character Markdown selection and a second rejected suggestion through matching, classification, novelty, support, task scope and recording. The loopback model deliberately misclassified a quoted “always” as a standing instruction. The human-only check prevented immediate promotion. One observation remained inactive, with the original words and reference tokens absent from the shared candidate.

The same exercise sent the messages through the history helper. Neither human-only consent nor preceding-exchange consent exposed the selected passages. Explicit selection consent yielded one paired seed and one corroborated lead from three human fields. Repeating the same comment on two selections retained both targets in one seed. All 51 pairs from the [published design transcript](history-context.md#inline-annotations) reached both the installed prompt hook's matching and feedback paths and the separately authorized history importer. The longest of those three prompts contained 2,597 characters of human text before attaching the selected passages.

These exercises check data flow and authority boundaries. They cannot measure how often a live model interprets references correctly. A separate historical [live practice replay](live-practice-transfer.md) reproduces all 38 requests on its original commit `50b3ac5`. On both `db32aa1` and the current revision it stops at the identical unrecorded overlap request in `extract-0`. Commit `08a8adc` changed that comparison to include explicit indices. The old scores cannot verify the new request. A [new measurement](live-practice-transfer.md#december-19-remeasurement) used the same inputs and now replays all 38 current requests.

```sh
bun run build
bun pm pack --ignore-scripts
bun --no-env-file evals/session/annotation-learning.ts
bun --no-env-file evals/session/codex-annotations.ts | diff -u evals/session/codex-annotations.json -
bun --no-env-file evals/session/history-context.ts | diff -u evals/session/history-context.json -
```

## Earlier behavior

**December 18 update.** The current exercise preserves a path, address and synthetic token in the explicit request. Injected roles, including a role split across answers, replace the old credential and path exclusions. See the [current evidence checks](authoring-tree/recursive/novelty.md#evidence-boundaries).

December 17, 2026 · AC 1.2, 1.3 and 2.1 · package 0.12.0 · Bun 1.4.4

The [runner](codex-annotations.ts) unpacks a freshly built package in an isolated project. It sends synthetic Codex `UserPromptSubmit` events to the installed prompt hook in separate processes. The three decision paths use a scripted loopback service. The [saved observations](codex-annotations.json) measure hook and provider input behavior. They do not measure desktop receipt or model accuracy.

- One ordinary prompt, three annotated prompts, two file requests and two clarification replies reached matching, session feedback and artifact feedback. All 24 calls received the expected human text. Selected excerpts, client instructions, source identifiers, attached filenames and paths, assistant questions and the unverified transcript reply were absent. No excluded marker remained in the stored state.
- The file wrapper used Windows line endings. Only the request reached the hook's decision paths. Two substantive answers separated by a bare “Yes.” became one prompt with the substantive answers in order. The approval disappeared.
- Three repeated deliveries varied the selection, file or question metadata. The clarification redelivery also changed “Yes.” to “OK!” Each produced zero requests and left state unchanged. The active obligation survived the new turns without repeating the instruction.
- Each of 22 rejected turns advanced the stored revision and left only an incomplete prompt with no active obligation or reusable scores. The five annotation cases, six file cases and eleven answer cases included broken or nested wrappers, ambiguous requests, approval-only replies, malformed items, unsafe fields and a credential split across answers. Together they generated zero requests. A valid prompt of each kind restored exactly one copy of the guidance after its group.

This uses the [same field decoders as history import](history-context.md#codex-annotation-and-consent-checks). The live hook treats a valid wrapped turn as one human prompt. Wrapped fields have no verified link to the preceding exchange, so both feedback paths omit that exchange. The matcher retains the ordinary ordered history under the rule's declared evidence requirements.

Reproduce from the project root after building the package.

```sh
bun --no-env-file evals/session/codex-annotations.ts | diff -u evals/session/codex-annotations.json -
```
