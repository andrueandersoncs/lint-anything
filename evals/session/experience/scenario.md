# Does the input imply this scenario?

The [trial](scenario.ts) uses the [session request planner](../../../session/scenario.ts) with Gemini Decision 2. Each question asks about one observable scenario. Each request has only the text of the latest event as input. An identifier such as `i0` connects the answer to the question locally. No rule name, earlier message, assistant selection, prompt wrapper or scoring descriptions are sent. This opt-in trial leaves the default hooks unchanged.

## What changed the result?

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

## Fresh examples through the contextual gate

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

The child received no parent wording or classification. Its position in the graph established what “it” could refer to. A separate local assertion parses two different selected assistant passages paired with “go for it” and verifies that both produce the same bytes as a plain human message. A message with a human restriction in another field preserves that restriction.

These synthetic examples establish feasibility for two paths. They do not measure broader accuracy, activation of live guidance or whether the active learning system handles every ambiguous assent. The existing learner can still pass assistant selections in other requests. No conclusion about permission to act follows from “go for it” alone.

## Reproduce one small experiment

Run one name at a time. Each invocation is limited to ten questions in total. The nine experiments used 39 live requests with 74 binary questions altogether. Results are stored by the SHA-256 digest of the serialized body in [scenario.json](scenario.json).

```sh
bun --no-env-file evals/session/experience/scenario.ts fresh --requests
bun --no-env-file evals/session/experience/scenario.ts fresh --strict
```

Use `original`, `revised`, `completion`, `explicit`, `subject`, `roots`, `actions`, `contrast` or `fresh`. The first five are exploratory and include uncertain answers. Only `fresh` uses the parent gate. `--requests` prints the body of each request on its own line. `--strict` requires complete results and correct decisions. By default the trial runs offline. Only `--live` submits missing bodies to the configured Google endpoint.
