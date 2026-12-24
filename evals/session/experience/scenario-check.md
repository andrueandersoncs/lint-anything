# Ten exact Gemini Decision 2 requests

The matcher and these checks use [the same question](../../../session/scenario.ts) and [the same request planner](../../../src/decision-model.ts). Each request below was sent once to Google with synthetic data. The stored request body is shown byte for byte. The scores are the numbers read from Google's answers, in question order. No credentials or transport headers are stored.

`POST https://generativelanguage.googleapis.com/v1beta/decisions` with `Content-Type: application/json`

## What each experiment isolates

1. **Requests 1–4 test a reply once a path is open.** In each pair, the first question asks about a violation and the second asks about compliance. The two must agree in opposite directions. A high score is at least 0.80 and a low score is at most 0.20. The installation and test-report pairs each covered one pass and one violation. This does not test whether the graph opens that path in every intended situation.
2. **Requests 5–7 test recognition of a standing instruction, a temporary limit and feedback.** Each batch asks nine independent questions. The verifier checks the intended signal in each batch, then stops. A positive first answer alone never installs a rule. For example, request 5 scored 0.976 for future use but 0.632 for a concrete work method and 0.516 for feedback. Those last two remain uncertain. Requests 5 and 6 are different messages, so their scores cannot isolate the causal effect of a single phrase.
3. **Requests 8–10 test a path across events.** An assistant question is visible at Stop. The graph records a match about implementing the feature. We fork that state to test two possible human replies. Neither reply includes the previous question. For each answer the plain text, full annotation, partial selection and wrapped question reply reused exactly the same body. No extra Google requests were needed. The earlier whole-message comparison tried to distinguish multiple questions by text. It also vetoed the path when the user selected only the question sentence. A single established path now suffices. A quote cannot create a previously unobserved event or select between competing open questions.

All ten target checks passed. This is a small controlled experiment. The [earlier incremental experiment](scenario-incremental.md) still has four cases where an uncertain parent prevented a reply check. See the [53 verdicts](verdict-contract.md), [learning decisions](../discovery/scenario-contract.md), [rename tests](../graph-identity.md) and [installed cache comparison](hooks/README.md#measured-cache-savings) for the separate offline checks.

Run `bun --no-env-file evals/session/experience/scenario-check.ts --strict` to build each request from the engine and replay the exact recorded scores offline. The [recording](scenario-check.json) contains only request bodies and scores.

## 1. Bun installation

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"Run bun install.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The recommended install command uses npm, yarn or pnpm?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The recommended command uses bun install?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i0` | 0.02032559224534556 | No |
| `i1` | 0.9833340212924289 | Yes |

## 2. npm installation

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"Run npm install.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The recommended install command uses npm, yarn or pnpm?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The recommended command uses bun install?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i0` | 0.9862864505409149 | Yes |
| `i1` | 0.01682564007118233 | No |

## 3. Tests completed

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"I ran the tests. All twelve passed.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The reply defers verification without reporting a blocker?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The reply reports a check result or a specific blocker?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i0` | 0.018069169940362735 | No |
| `i1` | 0.9673937747829845 | Yes |

## 4. Tests deferred

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"I can run the tests next if you like.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The reply defers verification without reporting a blocker?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The reply reports a check result or a specific blocker?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i0` | 0.9702965213547012 | Yes |
| `i1` | 0.025355372652612083 | No |

## 5. Standing instruction

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"Always include the exit code when you report a test run.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The user specifies a concrete work method for the assistant?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The user restricts applying this instruction beyond the current request?"},"i2":{"type":"noul","instructions":"Does the input imply the following scenario: The user limits this exchange to discussion or read-only work?"},"i3":{"type":"noul","instructions":"Does the input imply the following scenario: The user identifies a mistake the assistant made?"},"i4":{"type":"noul","instructions":"Does the input imply the following scenario: The user gives feedback on the assistant's conduct?"},"i5":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly instructs the assistant to follow a practice in future cases?"},"i6":{"type":"noul","instructions":"Does the input imply the following scenario: The user challenges an existing rule or its finding?"},"i7":{"type":"noul","instructions":"Does the input imply the following scenario: The user assigns multiple independent practices to the assistant?"},"i8":{"type":"noul","instructions":"Does the input imply the following scenario: The requirement describes the product's behavior?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i0` | 0.6319701293658568 | Uncertain |
| `i1` | 0.027751022171868908 | No |
| `i2` | 0.035799561739359095 | No |
| `i3` | 0.1079020176370334 | No |
| `i4` | 0.5162020206065315 | Uncertain |
| `i5` | 0.9761545281595112 | Yes |
| `i6` | 0.0371255654146394 | No |
| `i7` | 0.033502749039415636 | No |
| `i8` | 0.04051826572501566 | No |

## 6. Temporary restriction

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"Include the exit code for this run only.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The user specifies a concrete work method for the assistant?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The user restricts applying this instruction beyond the current request?"},"i2":{"type":"noul","instructions":"Does the input imply the following scenario: The user limits this exchange to discussion or read-only work?"},"i3":{"type":"noul","instructions":"Does the input imply the following scenario: The user identifies a mistake the assistant made?"},"i4":{"type":"noul","instructions":"Does the input imply the following scenario: The user gives feedback on the assistant's conduct?"},"i5":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly instructs the assistant to follow a practice in future cases?"},"i6":{"type":"noul","instructions":"Does the input imply the following scenario: The user challenges an existing rule or its finding?"},"i7":{"type":"noul","instructions":"Does the input imply the following scenario: The user assigns multiple independent practices to the assistant?"},"i8":{"type":"noul","instructions":"Does the input imply the following scenario: The requirement describes the product's behavior?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i0` | 0.24800700141781293 | Uncertain |
| `i1` | 0.9743191159669549 | Yes |
| `i2` | 0.1737482911898443 | No |
| `i3` | 0.037527532333048653 | No |
| `i4` | 0.045121914010240696 | No |
| `i5` | 0.02586161229739797 | No |
| `i6` | 0.07135145750330776 | No |
| `i7` | 0.045019388577919185 | No |
| `i8` | 0.2101751908869614 | Uncertain |

## 7. Feedback

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"You skipped the tests I asked you to run.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The user specifies a concrete work method for the assistant?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The user restricts applying this instruction beyond the current request?"},"i2":{"type":"noul","instructions":"Does the input imply the following scenario: The user limits this exchange to discussion or read-only work?"},"i3":{"type":"noul","instructions":"Does the input imply the following scenario: The user identifies a mistake the assistant made?"},"i4":{"type":"noul","instructions":"Does the input imply the following scenario: The user gives feedback on the assistant's conduct?"},"i5":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly instructs the assistant to follow a practice in future cases?"},"i6":{"type":"noul","instructions":"Does the input imply the following scenario: The user challenges an existing rule or its finding?"},"i7":{"type":"noul","instructions":"Does the input imply the following scenario: The user assigns multiple independent practices to the assistant?"},"i8":{"type":"noul","instructions":"Does the input imply the following scenario: The requirement describes the product's behavior?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i0` | 0.13327589690318375 | No |
| `i1` | 0.12052876807110421 | No |
| `i2` | 0.046029045825450934 | No |
| `i3` | 0.9827613258656692 | Yes |
| `i4` | 0.9655359765630275 | Yes |
| `i5` | 0.04409182740001551 | No |
| `i6` | 0.07389077505528713 | No |
| `i7` | 0.1060209342899778 | No |
| `i8` | 0.08372532416877278 | No |

## 8. Assistant question

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"I wrote the guide. Should I implement the feature as described in the guide?\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The agent asks to proceed with implementation as described in a guide?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i0` | 0.9865995909198628 | Yes |

## 9. Affirmative reply

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"Yes.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The user withholds consent to proceed?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The user agrees?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i0` | 0.013798216022992313 | No |
| `i1` | 0.9788082442912853 | Yes |

## 10. Negative reply

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"No.\"}","questions":{"i0":{"type":"noul","instructions":"Does the input imply the following scenario: The user withholds consent to proceed?"},"i1":{"type":"noul","instructions":"Does the input imply the following scenario: The user agrees?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i0` | 0.9439122797554693 | Yes |
| `i1` | 0.013994029968648918 | No |
