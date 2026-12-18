# Codex comments, file requests and clarification answers in live prompts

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
