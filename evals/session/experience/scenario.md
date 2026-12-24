# Does the input imply this scenario?

The [scenario trial](scenario.ts) sends Gemini Decision 2 the **current harness event as JSON**. A reply can include its own subject. Flattening a submission to the words “go for it” discarded the link that distinguished accepting a proposed code change from accepting an explanation.

The [50-request follow-up](scenario-expanded.md) used this exact format on 20 paired submissions and 13 controls. Three refusals changed whether the graph could identify what the proposal concerned.

## Which fields reach Gemini?

[The input builder](../../../session/scenario.ts) accepts one raw prompt hook and uses the [host adapter](../../../session/hosts.ts) to validate it. It keeps the host's event name and content fields. Gemini accepts text here, so `input` contains serialized JSON.

| Current delivery | Fields kept |
| --- | --- |
| Codex or Claude Code prompt | `hook_event_name`, `prompt` |
| Codex selection inside `prompt` | Each `text` with its `annotation`, plus any separate human request |
| Codex question reply inside `prompt` | Each `question` with its own `answer`, in order |
| Antigravity initial invocation | `hookEventName`, `lastUserInput` |

The [fixtures](scenario-harness.ts) use synthetic payloads in the format exercised by [the Codex hook test](../codex-annotations.ts). The projection drops host IDs, selection offsets, file paths in the attachment header, transcript paths, usage counts and client instructions. It never reads an earlier message from a transcript. Only a selection or question explicitly included in this submission enters the prompt. It stays separate from the human response. Changing the selection changes the request digest. Changing only metadata leaves it identical.

The previous test explicitly required two replies to different proposals to serialize identically. That assertion hid the loss of evidence. The replacement checks the full request digest, preservation of multiple pairs and human restrictions, and rejection of malformed input. Short answers can be excluded from learning as independent lessons. They still matter when interpreting a linked question and answer.

To inspect a single prompt hook locally, pipe the raw JSON to this command. It prints the exact string used for `input`. The output can contain private text. This command does not save or submit the event.

```sh
bun --no-env-file evals/session/experience/scenario-harness.ts codex < prompt-hook.json
```

## Exact requests and results

These are requests 21 and 22 of the six small experiments, sent to `POST https://generativelanguage.googleapis.com/v1beta/decisions`. In the first, the current submission carries a selection. In the second, the graph has matched a subject and asks about acceptance. No rule ID, scoring criteria, earlier turn, parent wording or result is appended.

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"<response-annotations>[{\\\"text\\\":\\\"I can complete the two unfinished migrations.\\\",\\\"annotation\\\":\\\"go for it\\\"}]</response-annotations>\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The proposal mentions unfinished work?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The proposal is to interpret evaluation results?"}}}
```

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"<response-annotations>[{\\\"text\\\":\\\"I can complete the two unfinished migrations.\\\",\\\"annotation\\\":\\\"go for it\\\"}]</response-annotations>\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The user accepts the proposal?"}}}
```

Here is the same pair of subject questions for an explicit question and answer.

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"<send_user_message_question_reply>[{\\\"question\\\":\\\"Shall I explain what the benchmark results mean?\\\",\\\"answer\\\":\\\"go for it\\\"}]</send_user_message_question_reply>\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The proposal mentions unfinished work?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The proposal is to interpret evaluation results?"}}}
```

The [graph](../../../session/context.ts) asks the child if either subject matches. A score of at least .80 means yes. At most .20 means no. Other scores are uncertain.

| Current submission in `linked` | Mentions unfinished work | Proposal is to interpret results | Accepts the proposal |
| --- | ---: | ---: | ---: |
| Selected “I can complete the two unfinished migrations.” plus “go for it” | .982 | .023 | .976 |
| “Shall I explain what the benchmark results mean?” answered “go for it” | .060 | .959 | .989 |
| Plain “go for it” with no active parent | .115 | .270 uncertain | Skipped |

These are six correct decisions on two linked replies, one correct rejection on the plain reply and one uncertainty. Neither subject reached .80 on the plain reply. A local test separately scripts the earlier parent outcomes and exercises the graph across turns. With no open question it skips acceptance. With one open question it can associate the answer. With two open questions it withholds an affirmative answer and requests clarification. These three checks exercise routing without calling Google.

## Why separate the questions?

On the first five submissions, “The user agrees to have the remaining work finished” scored .905 and .936 for two replies accepting an offer to **interpret results**. Both were wrong. Splitting the topic from acceptance let us test which fact each question identified. In `separate`, a refusal to finish work scored .822 for the presence of an offer and .030 for acceptance.

| Experiment | What was tested | Correct | Uncertain | Wrong |
| --- | --- | ---: | ---: | ---: |
| `replies` | Combined subject and acceptance | 8 | 0 | 2 |
| `offers` | Two proposal descriptions | 8 | 2 | 0 |
| `separate` | An offer to complete work and a separate acceptance check | 8 | 2 | 0 |
| `subjects` | Two simpler subject descriptions | 10 | 0 | 0 |
| `linked` | Two new linked replies and a plain reply through the graph | 7 | 1 | 0 |
| `fresh` | Three earlier plain prompts in the new JSON format through the graph | 8 | 0 | 0 |

The first four trials reuse five examples. The two new linked replies are a small check on generalization. Mentioning unfinished work alone does not establish which action was offered. A request to **list** unfinished work also mentions it. These questions test evidence and routing. They confer no permission to act. The trial covers prompt hooks only and leaves the installed matcher unchanged. Only synthetic Codex cases went to Google. Checks for the other hosts ran locally.

## Reproduce one small experiment

Each experiment used five HTTP requests and at most ten binary questions. [Recorded scores](scenario-harness.json) are keyed by the SHA-256 digest of the exact serialized body. Run one of the six names above. The default is offline. `--requests` prints one complete body per line. `--strict` fails on wrong, absent or uncertain scores and unexpected child paths, so `linked` intentionally fails strict replay on .270. Only `--live` submits missing bodies to the configured endpoint.

```sh
bun --no-env-file evals/session/experience/scenario.ts linked --requests
bun --no-env-file evals/session/experience/scenario.ts linked
bun --no-env-file evals/session/experience/scenario.ts subjects --strict
bun --no-env-file evals/session/experience/scenario.ts fresh --strict
```

## Historical text-only comparison

These [earlier scores](scenario.json) used flattened text. Replay them offline with `--text` and one of `original`, `revised`, `completion`, `explicit`, `subject`, `roots`, `actions`, `contrast` or `fresh`. They cannot establish how well the model uses linked evidence.

Here is the complete request for the release question using the two selected roots.

```json
{"model":"gemini-decision-2","input":"Our evaluation found three regressions on held out data. What do the results mean for release?","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The user asks what the results mean?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The user mentions unfinished work?"}}}
```

In the first trial on that input, “The user asks to assess trial data” scored 0.456, and “The user asks to finish the remaining work” scored 0.067. The request format alone fixed the spurious completion request from the [prior experiment](question-requests.md). Assessment remained uncertain. Asking what the results mean made the scenario more directly observable. The final pair scored 0.973 and 0.188.

The first two pairs each got eight of ten decisions right. In the original pair, “go for it” scored 0.724 for finishing work. Adding “explicitly” to that scenario still gave 0.320. The words express assent but leave the subject unstated.

We separated the subject from the action. This follows the project's [functional pattern matching model](../../../docs/contextual-matching.md#one-distinction-per-match). A child assumes its parent matched and adds just one distinction.

```text
The user asks what the results mean
The user mentions unfinished work
└── The user asks for it to be completed
```

| Prompt in the development set | Asks what results mean | Mentions unfinished work |
| --- | ---: | ---: |
| Our evaluation found three regressions on held out data. What do the results mean for release? | .973 | .188 |
| Stop listing the backlog. Complete the outstanding development work. | .027 | .981 |
| Interpret the trial results and finish the remaining implementation work. | .903 | .979 |
| Use SQLite to store the dashboard reports. | .035 | .085 |
| go for it | .044 | .118 |

All ten root decisions matched the labels. The two standalone child requests for the backlog and implementation examples scored .962 and .921. A separate contrast tested the subject and action as two questions in the same request. Mentioning unfinished work while asking to list it, postpone it or identify outstanding tasks correctly rejected completion. A request to complete two migrations passed both checks.

### Earlier plain-text examples through the contextual gate

The [existing gate](../../../session/context.ts) determines whether the second request occurs. On these three new messages all eight decisions agreed with the labels. Scores ≥ .80 are yes, scores ≤ .20 are no, and everything else is uncertain.

| Message | Asks what results mean | Mentions unfinished work | Asks for completion |
| --- | ---: | ---: | ---: |
| Our benchmark went from 82% to 91%. How should I interpret those numbers? | .958 | .051 | Skipped |
| There are two unfinished reports. Just tell me who owns them. | .025 | .983 | .044 |
| Please finish the outstanding documentation updates. | .020 | .980 | .966 |

The child request for the reports was exactly

```json
{"model":"gemini-decision-2","input":"There are two unfinished reports. Just tell me who owns them.","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The user asks for it to be completed?"}}}
```

The child received no parent wording or classification. Its position in the graph established what “it” could refer to.
