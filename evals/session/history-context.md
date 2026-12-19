# Context for session feedback

**December 18 update.** The credential and path exclusions below describe the December 17 run. The current exercise checks embedded roles and quotations instead. A consented prompt containing an address, path and synthetic token reached the loopback provider. See the [current evidence checks](authoring-tree/recursive/novelty.md#evidence-boundaries).

**December 17, 2026 · AC 3.1, 5.1–5.3.** The [runner](history-context.ts) packed version 0.12.0 with Bun 1.4.4 and unpacked it in a temporary directory. Three user messages come from the published [design discussion](../../docs/design-session.md). The export metadata, other exchanges, draft, examples and loopback decision responses are synthetic. [Recorded observations](history-context.json) cover the installed workflow. Actual export coverage, recognition accuracy and independent agent authorship remain unmeasured here.

The human correction was “No, please use the other mode next time.” The fixture requires a linked draft creation with a successful result before recognizing it. A human request alone leaves the mode unknown.

| Check | Expected and observed |
| --- | --- |
| Consent | Declined import and an invalid context setting generated zero model requests. The default scope sent human messages only. Of 14 eligible messages, 9 included a preceding human request. None supplied evidence for the correction. |
| Ordered exchange | With separate permission, 3 of 14 messages had usable preceding exchanges. Claude Code and Codex supplied a prompt, proposal, result and final answer. Antigravity supplied the first three events. Each used a local call label. |
| Privacy and provenance | Both scopes excluded one mixed-checkout file, one message at the exclusive cutoff and two duplicate incidents. The expanded scope dropped context on sensitive, quoted or long replies, a time reversal, an orphan result and a changed tool argument. Zero excluded markers reached model requests, helper output or shared evidence. |
| Recording | One verbatim copy of the visible reply was rejected. The same source could then record a synthetic pair. All three independent sessions supported one group. The first stayed inactive. Reimport added no leads. Three historical scope checks and a separate live scope check saw the ordered context. |
| Verification and organization | The packaged helper activated the rule after replay, then checked a proposed parent shared with a separate reporting rule. Both obligations retained their labeled behavior. The historical workflow created no live impact database. |
| Transfer | A fresh project received only the frozen Markdown graph, fingerprint `805a099742ce1bdf`. The rule disclosed on 1/1 new creation requests and 0/2 review or deployment requests. The ordinary CLI retained its session-only exit code of 2. |

## Codex annotation and consent checks

The current desktop format records a completed `UserMessage` inside `event_msg.item_completed`. The importer accepts one plain `text` element from that event. A second file containing only model-facing `response_item` rows supplied zero human messages. A mirror in the older `user_message` format was ignored when the completed form existed in the same file within the approved interval. The earlier three-host fixture still exercises legacy-only exports.

In a resumed export, one legacy correction produced identical provider input in three trials. The first used the original file. The second appended a completed user turn after the cutoff. The third placed completed turns before the start and at the exclusive end. Between two in-range completed turns, a skipped legacy event cleared the preceding exchange. A foreign thread after the cutoff still invalidated the entire file and caused zero requests.

The packaged desktop fixture passed five human messages to the loopback endpoint. Ten events were excluded for project instructions, environment or IDE context, mixed content, an unsupported field, embedded elements, a credential, metadata or the date cutoff. Three files had a foreign thread, missing thread or different checkout. Each file was rejected in full before any of its messages reached the fixture.

### File references and clarification answers

The original importer dropped explicit requests attached to file lists and complete replies to clarification questions. A synthetic reply preceded by prose could expose the assistant's question, and a plain absolute home path could pass the text screen.

With the revised importer the packed helper assessed seven fields in each consent mode. One was an explicit request below a file list, two were substantive answers to separate questions, and four were ordinary prompts. The provider received no file metadata, question text, question IDs, unrelated prior exchange or synthetic secrets. The helper excluded 20 inputs, including malformed and nested envelopes, four bare confirmations or refusals, private paths and a credential split between answers. Neither consent scope produced a candidate in this scripted fixture.

The importer treats these requests and answers in isolation. They cannot borrow a preceding exchange or supply context for the next one. A multiple-choice answer may contain wording originally offered by an agent. Its presence alone cannot establish a durable preference. Local path screening covers common home and temporary directories and remains best effort.

### Inline annotations

**December 19 update.** The [packed importer](history-context.ts) reproduced the original 54 human fields with no selected text by default. With separate `selectionConsent`, all 51 comments carried exactly the corresponding selected passage from the public transcript. The three standalone requests remained separate. The [live exercise](codex-annotations.md) also checks that two targets of the same short comment survive deduplication without creating a second vote.

The [installed scope exercise](annotation-learning.ts) checked eight combinations of a turn-wide restriction in a comment or request, selection sharing on or off, and recognition or discovery. All eight excluded the three restricted fields and assessed the following request without prior context. All four discovery runs retained only that following request for corroboration. The loopback decisions test how the importer applies a restriction. Recognition accuracy on real restrictions remains unmeasured. Run `bun --no-env-file evals/session/annotation-learning.ts` after building and packing.

The original decoder joined every comment and request before applying the 1,000-character limit. That lost all three annotated messages in the published discussion. The revised importer treats separate comments on different selections independently. It evaluates a single comment with its accompanying request as before.

| Public message | Combined human text, characters | Comments | Requests | Fields assessed |
| --- | ---: | ---: | ---: | ---: |
| [4](../../docs/design-session.md#message-4-user) | 1,073 | 11 | 1 | 12 |
| [9](../../docs/design-session.md#message-9-user) | 2,597 | 25 | 1 | 26 |
| [12](../../docs/design-session.md#message-12-user) | 1,004 | 15 | 1 | 16 |

The packed helper received these messages as completed `UserMessage` events and sent exactly the 51 comments and three requests to the loopback fixture, each with an empty prior. All belonged to one session. Reimporting a copy added zero independent sources. An isolated “agreed” has no selected assistant text to establish what the user agreed to. The 54 fields measure extraction coverage only.

In another fixture an overlong comment was excluded without losing its sibling. Two credentials split between comments and a tagged instruction were rejected. Even with explicit context consent, a single annotated correction did not inherit the immediately preceding assistant reply. A selection can target an older message. Only the explicit request provided context for the following turn. Nine fields reached the fixture, one with prior context. The [live prompt exercise](codex-annotations.md) covers delivery and recovery through the packed hook.

A separate packed run supplied five synthetic Codex exports in each consent mode. Four were rejected as unavailable. These covered a subagent, a fork, a foreign thread in the same file and a command using another checkout. The fifth file included a local file URL for the original checkout and 13 user events. Three messages reached the decision fixture. One combined the human annotation with the accompanying request, another preserved a request without a comment, and the last had no remaining context after a screened credential.

The other ten messages contained an empty selection, a quoted comment, two malformed annotation wrappers, a sensitive annotation and five synthetic bare credentials. No selected assistant excerpts, wrapper instructions, source IDs or credential markers appeared in recognition requests. The same filters applied with and without optional context. This demonstrates handling of those formats. Screening is best effort and requires the user to exclude sensitive exports.

The first run exposed a defect in human-only mode. A foreign checkout on an assistant row failed to disqualify its export. The importer now validates origin independently of the selected transmission scope. The [existing chronological replay](learning.md) separately exercises later prompts, actions, results, replies and corrections, including a convention first observed after the cutoff.

## Reproduce

From the checkout with dependencies installed, build the package and compare a fresh run with the saved observations.

```sh
bunx tsc --noEmit
bun run build
bun --no-env-file evals/session/history-context.ts | diff -u evals/session/history-context.json -
```
