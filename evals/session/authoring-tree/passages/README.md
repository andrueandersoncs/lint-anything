# Which human passage supports a practice?

December 19, 2026 · AC 3.1 and 5.1–5.2 · Local Gemini Decision 2 trials

A person can ask for a method in one comment, decline another suggestion and ask a separate question in the same turn. The previous check could take the method and the situation from different fields. Each candidate now needs a single unambiguous comment or request that supports both. A separate judgment checks that the human assigned that activity to the agent. The entire turn can still veto the proposal. A source identifies a field, which may contain several sentences.

## Decisions after a method has been proposed

Each row compares identical inputs using the [frozen questions and criteria](protocol.md). The first two numeric columns count correct source decisions, including correct rejections. The last two also require the final live observation checks to pass for positives. The earlier implementation gets credit for correct acceptances without identifying the source. A new acceptance must identify the exact expected human field.

| Synthetic panel | Earlier source | Revised source | Earlier record | Revised record |
| --- | ---: | ---: | ---: | ---: |
| [Development](development.json) | 56/72 | 67/72 | 56/72 | 67/72 |
| [First independent source check](independent.json) | 16/24 | 23/24 | 12/24 | 23/24 |
| [First independent recording check](verification.json) | 13/20 | 17/20 | 12/20 | 16/20 |
| [Fresh confirmation after revisions](confirmation.json) | 23/24 | 23/24 | 17/24 | 23/24 |

Only the last panel was unseen by the final recording revision. It accepted 11/12 valid practices, including six standing instructions, rejected 12/12 negatives and lost no previously correct cases. The whole-turn model was uncertain on adj-09. Across all panels, 59/70 positives reached recording, up from 27/70. No negative reached recording in either version. The new source check prevented one incorrect earlier source decision. Ten positives stopped at the whole-turn check and one at the additional limits check. This is a descriptive comparison of fixed examples. It does not estimate autonomous learning or rule activation rates.

On development, field-only scope accepted two unrelated activities, and assignment alone accepted one. The conjunction accepted neither. The first recording revision lost w11 and accepted only two of the twelve positives on the independent source panel. Its question framed standing practices as requests for immediate work. The final revision covers both, and checks whether following the proposal breaches any limit. The earlier results remain in the fieldOnly, assignmentOnly and initial columns. One five-second provider timeout interrupted the first recording experiment. The run resumed using the saved responses, requesting only missing scores. Latency was outside this experiment.

The historical helper previously asked about repeated corrections while recording an individual observation. On the same bound examples with the same turn veto, that question set accepted 39 of the 59 practices accepted by the revised observation check, with no unique successes. Historical corroboration and live extraction now share that check for annotated practices. The assembled rule still undergoes separate verification against the accumulated evidence.

## Before extraction

[Invitation replay](invitations.ts) builds the earlier prompt hook from 5d112aa and runs both versions on the same first turns. A restriction score could reflect a refusal of an unrelated task. A follow-up now checks for whole-turn restrictions in the human words alone and asks separately whether an unaffected method remains. It can invite a review only. The [first attempt](initial/invitations.json) required a low exclusion score and followed up on none of the 20 cases.

| Panel | Earlier valid invitations | Revised valid invitations | Revised unwanted invitations |
| --- | ---: | ---: | ---: |
| [Development](invitations.json) | 1/10 | 4/10 | 0/10 |
| [Fresh confirmation](offer-results.json) | 3/8 | 5/8 | 0/8 |

There were no new unwanted invitations or lost valid invitations. Nine requested methods across the two panels still received no invitation. Further work should distinguish a local refusal from a turn-wide restriction at intake, especially when the initial method score is uncertain. These mixed prompts were deliberately difficult. Their denominator differs from the proposed-practice tests.

The [next comparison](mixed/README.md) preserves these results by building both archived hooks. It checks the current packaged hook against 3f0282d and follows each of the nine misses through extraction and inactive recording.

## Packaged behavior and reproduction

[Installed helper trials](installed.ts) exercised a compression comparison with an unrelated declined publishing suggestion. The historical importer and the live prompt helper each recorded the request and comment variants once, inactive. The private trace linked to the correct human field. The shared proposals omitted the original text and quoted selections. [Deterministic package checks](../../annotation-learning.ts) also exercised crossed scopes, isolated objections, competing comments, selection consent, incomplete turns, duplicate imports and paraphrase checks.

A manual replay of the previously missed human request about unfinished work reached extraction in a disposable checkout. The original observation check was uncertain. With the same narrow proposal and situation, the revised record check accepted the request. Its local trace pointed to the request and the proposal remained inactive. No user text, traces, credentials or handles from that trial are stored here. The existing desktop thread still had zero retained prompt hooks. This was an explicit replay.

Run `bun --no-env-file evals/session/regression/local.ts 5d112aa` to build a disposable package, check the CLI and replay the measurements. The decision ledgers store input hashes, scores and usage. They cover multiple variants and reuse identical requests. A live invocation fills missing scores only.
