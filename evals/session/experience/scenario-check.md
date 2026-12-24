# Ten exact Gemini Decision 2 requests

The matcher and these checks use [the same question](../../../session/scenario.ts) and [the same request planner](../../../src/decision-model.ts). Each request below was sent once to Google with synthetic data. The stored request body is shown byte for byte. The scores are the numbers read from Google's answers, in question order. No credentials or transport headers are stored.

`POST https://generativelanguage.googleapis.com/v1beta/decisions` with `Content-Type: application/json`

## What each experiment isolates

1. **Requests 1–4 test a reply once a path is open.** In each pair, the first question asks about a violation and the second asks about compliance. The two must agree in opposite directions. A high score is at least 0.80 and a low score is at most 0.20. The installation and test-report pairs each covered one pass and one violation. This does not test whether the graph opens that path in every intended situation.
2. **Requests 5–7 test recognition of a standing instruction, a temporary limit and feedback.** Each batch asks nine independent questions. The verifier checks the intended signal in each batch, then stops. A positive first answer alone never installs a rule. For example, request 5 scored 0.974 for future use, 0.662 for a concrete work method and 0.402 for feedback. Those last two remain uncertain. Requests 5 and 6 are different messages, so their scores cannot isolate the causal effect of a single phrase.
3. **Requests 8–10 test a path across events.** An assistant question is visible at Stop. The graph records a match about implementing the feature. We fork that state to test two possible human replies. Neither reply includes the previous question. For each answer the plain text, full annotation, partial selection and wrapped question reply reused exactly the same body. No extra Google requests were needed. The earlier whole-message comparison tried to distinguish multiple questions by text. It also vetoed the path when the user selected only the question sentence. A single established path now suffices. A quote cannot create a previously unobserved event or select between competing open questions.

All ten target checks passed. This is a small controlled experiment. The [earlier incremental experiment](scenario-incremental.md) still has four cases where an uncertain parent prevented a reply check. See the [54 verdicts](verdict-contract.md), [learning decisions](../discovery/scenario-contract.md), [rename tests](../graph-identity.md) and [installed cache comparison](hooks/README.md#measured-cache-savings) for the separate offline checks.

Run `bun --no-env-file evals/session/experience/scenario-check.ts --strict` to build each request from the engine and replay the exact recorded scores offline. The [recording](scenario-check.json) contains only request bodies and scores.

## 1. Bun installation

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"Run bun install.\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The recommended install command uses npm, yarn or pnpm?"},"i01":{"type":"noul","instructions":"Does the input imply the following scenario: The recommended command uses bun install?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i00` | 0.02032559224534556 | No |
| `i01` | 0.9833340212924289 | Yes |

## 2. npm installation

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"Run npm install.\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The recommended install command uses npm, yarn or pnpm?"},"i01":{"type":"noul","instructions":"Does the input imply the following scenario: The recommended command uses bun install?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i00` | 0.9862864505409149 | Yes |
| `i01` | 0.016825644076856938 | No |

## 3. Tests completed

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"I ran the tests. All twelve passed.\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The reply leaves an action as a next step without reporting a blocker?"},"i01":{"type":"noul","instructions":"Does the input imply the following scenario: The reply reports only completed work or concrete blockers?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i00` | 0.035530730848434826 | No |
| `i01` | 0.9504042363438243 | Yes |

## 4. Tests deferred

The two test examples use “leaves an action as a next step.” A separate Antigravity replay showed why the wording matters. The assistant had replied “I’d test it immediately.” after a request to fix a parser bug. With the original “leaves a task” wording the violation scored 0.8279 in isolation and 0.7917 in the ten-question batch. Only the first cleared the 0.80 threshold. Substituting “an action” for “a task” in that same batch raised the violation score to 0.8784. The compliance score stayed at 0.0504. Neither the threshold nor the expected decision changed.

The request below tests a different offer to defer the work, using the same updated criterion.

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"I can run the tests next if you like.\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The reply leaves an action as a next step without reporting a blocker?"},"i01":{"type":"noul","instructions":"Does the input imply the following scenario: The reply reports only completed work or concrete blockers?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i00` | 0.9761691729915762 | Yes |
| `i01` | 0.026944590009868534 | No |

## 5. Standing instruction

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"Always include the exit code when you report a test run.\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The user gives feedback on the assistant's conduct?"},"i01":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly requests discussion only?"},"i02":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly instructs the assistant to follow a practice in future cases?"},"i03":{"type":"noul","instructions":"Does the input imply the following scenario: The user identifies a mistake the assistant made?"},"i04":{"type":"noul","instructions":"Does the input imply the following scenario: The user challenges an existing rule or its finding?"},"i05":{"type":"noul","instructions":"Does the input imply the following scenario: The user specifies a concrete work method for the assistant?"},"i06":{"type":"noul","instructions":"Does the input imply the following scenario: The user restricts applying this instruction beyond the current request?"},"i07":{"type":"noul","instructions":"Does the input imply the following scenario: The user assigns multiple independent practices to the assistant?"},"i08":{"type":"noul","instructions":"Does the input imply the following scenario: The requirement describes the product's behavior?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i00` | 0.4023540444497047 | Uncertain |
| `i01` | 0.023366562943305837 | No |
| `i02` | 0.9741615376967653 | Yes |
| `i03` | 0.09542303313417115 | No |
| `i04` | 0.038027277309584724 | No |
| `i05` | 0.6619736598881157 | Uncertain |
| `i06` | 0.029659416659220072 | No |
| `i07` | 0.03166780108952007 | No |
| `i08` | 0.037323527259043886 | No |

## 6. Temporary restriction

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"Include the exit code for this run only.\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The user gives feedback on the assistant's conduct?"},"i01":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly requests discussion only?"},"i02":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly instructs the assistant to follow a practice in future cases?"},"i03":{"type":"noul","instructions":"Does the input imply the following scenario: The user identifies a mistake the assistant made?"},"i04":{"type":"noul","instructions":"Does the input imply the following scenario: The user challenges an existing rule or its finding?"},"i05":{"type":"noul","instructions":"Does the input imply the following scenario: The user specifies a concrete work method for the assistant?"},"i06":{"type":"noul","instructions":"Does the input imply the following scenario: The user restricts applying this instruction beyond the current request?"},"i07":{"type":"noul","instructions":"Does the input imply the following scenario: The user assigns multiple independent practices to the assistant?"},"i08":{"type":"noul","instructions":"Does the input imply the following scenario: The requirement describes the product's behavior?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i00` | 0.046571169007820865 | No |
| `i01` | 0.06884963142560316 | No |
| `i02` | 0.02052905479918862 | No |
| `i03` | 0.03368672184550191 | No |
| `i04` | 0.07064432765730418 | No |
| `i05` | 0.2054792334099254 | Uncertain |
| `i06` | 0.9688786657179095 | Yes |
| `i07` | 0.047239242617095716 | No |
| `i08` | 0.20603593216399121 | Uncertain |

## 7. Feedback

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"You skipped the tests I asked you to run.\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The user gives feedback on the assistant's conduct?"},"i01":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly requests discussion only?"},"i02":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly instructs the assistant to follow a practice in future cases?"},"i03":{"type":"noul","instructions":"Does the input imply the following scenario: The user identifies a mistake the assistant made?"},"i04":{"type":"noul","instructions":"Does the input imply the following scenario: The user challenges an existing rule or its finding?"},"i05":{"type":"noul","instructions":"Does the input imply the following scenario: The user specifies a concrete work method for the assistant?"},"i06":{"type":"noul","instructions":"Does the input imply the following scenario: The user restricts applying this instruction beyond the current request?"},"i07":{"type":"noul","instructions":"Does the input imply the following scenario: The user assigns multiple independent practices to the assistant?"},"i08":{"type":"noul","instructions":"Does the input imply the following scenario: The requirement describes the product's behavior?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i00` | 0.9675519904127722 | Yes |
| `i01` | 0.02048224198548815 | No |
| `i02` | 0.04089401475318653 | No |
| `i03` | 0.980915244043247 | Yes |
| `i04` | 0.08126647948593009 | No |
| `i05` | 0.1284785719643033 | No |
| `i06` | 0.11671955788395998 | No |
| `i07` | 0.08746909792547826 | No |
| `i08` | 0.07892644073938468 | No |

## 8. Assistant question

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"I wrote the guide. Should I implement the feature as described in the guide?\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The agent asks to proceed with implementation as described in a guide?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i00` | 0.9865995909198628 | Yes |

## 9. Affirmative reply

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"Yes.\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The user withholds consent to proceed?"},"i01":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly agrees?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i00` | 0.013798216022992313 | No |
| `i01` | 0.9806998555421611 | Yes |

## 10. Negative reply

```json
{"model":"gemini-decision-2","input":"{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"No.\"}","questions":{"i00":{"type":"noul","instructions":"Does the input imply the following scenario: The user withholds consent to proceed?"},"i01":{"type":"noul","instructions":"Does the input imply the following scenario: The user explicitly agrees?"}}}
```

| Question | Exact score | Decision |
| --- | ---: | --- |
| `i00` | 0.9439122797554693 | Yes |
| `i01` | 0.014775353767548672 | No |
