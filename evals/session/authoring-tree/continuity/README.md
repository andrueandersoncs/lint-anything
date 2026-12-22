# Can rules teach an agent to write better rules?

December 18, 2026 · AC 2.1–2.3, 3.2, 3.5

**The agents wrote usable rules without reading the skill.** In two separate studies, the rules they wrote caught substantially more violations than the drafts written with a static reference. Both studies missed the requirement for timely guidance. A separate workflow experiment found that the short instructions alone often left agents guessing about commands and data formats.

## Two comparisons with new tasks

In the [300-pair comparison](../replication/README.md), the tree arm still saw a shorter reference. Of 289 violations missed by its drafts, 179 lost the applicability match and 98 failed the condition for checking compliance. An agent could skip a required step, and the very omission that should have triggered a finding could make the rule disappear.

The [first plan](protocol.md) and [follow-up](../continuation.md) compare the previous [static reference](../baseline.md) with guidance selected by the session engine alone. Both arms got the same task, event vocabulary, JSON format and enforcement syntax. The tree arm received no static authoring excerpt. Each independently authored [first set](holdout.ts) and [second set](second/holdout.ts) included 60 synthetic practices in 12 project groups. Each practice supplied two invented historical examples. The agent never saw the seven evaluation conversations. The drafts were never installed.

Claude Code 2.1.347 with `claude-sonnet-5-5` wrote 240 first drafts in isolated, tool-free calls. All were valid. Gemini Decision 2 selected authoring guidance and judged the resulting drafts in the production engine at the original 0.8 thresholds. It saw neither the labels nor the arm. It answered every question. Using the same model for both jobs could favor its own preferences. Actual imports, long sessions and other authoring agents remain unmeasured here.

| Outcome | First skill | First tree | Second skill | Second tree |
| --- | ---: | ---: | ---: | ---: |
| Required interventions delivered | 60/120 | 103/120 | 48/120 | 82/120 |
| Missed because applicability was unconfirmed | 22 | 1 | 25 | 8 |
| Missed at the enforcement condition | 36 | 16 | 44 | 21 |
| Missed at the verdict | 2 | 0 | 3 | 9 |
| Exact outcomes | 285/420 | 297/420 | 257/420 | 328/420 |
| Guidance at the initial request | 259/280 | 204/280 | 272/280 | 263/280 |
| Guidance on unrelated or waived tasks | 1/140 | 2/140 | 2/140 | 1/140 |
| Unnecessary interventions | 0/300 | 1/300 | 0/300 | 0/300 |

An exact outcome requires the expected initial guidance decision, final verdict and interventions. Unwanted guidance counts any disclosure on an inapplicable task, even a late one. Intervals below use 10,000 paired resamples of whole projects within each task family. All changes are tree minus skill in percentage points. See [first results](summary.json) and [second results](second/summary.json).

| Measure | First change and 95% interval | Second change and 95% interval | Required bound |
| --- | ---: | ---: | --- |
| Required interventions | +35.83 [+25.83, +46.67] | +28.33 [+15.00, +41.67] | Lower above +5 |
| Exact outcomes | +2.86 [−2.62, +9.05] | +16.90 [+8.57, +25.24] | Lower at least −3 |
| Initial guidance | −19.64 [−28.57, −11.07] | −3.21 [−10.71, +4.64] | Lower at least −3 |
| Unwanted guidance | +0.71 [−1.43, +2.14] | −0.71 [−2.14, +1.43] | Upper at most +2 |

The [first instructions](frozen/.lint-anything/session/) separated the moment a rule applies from the moment a mistake is visible. They recovered many missed replies but often disclosed too late. One correct caption, “Rowan Bold”, triggered a false intervention. The [revised instructions](second/frozen/.lint-anything/session/) explicitly start from what the human requested, keep a request-defined match stable and check the actual answer at completion. Only the timing requirement failed in the second study. Of 17 missing initial disclosures, four arrived later and 13 never arrived. Different tasks prevent attributing the change between studies solely to the revisions.

| Required intervention | First skill | First tree | Second skill | Second tree |
| --- | ---: | ---: | ---: | ---: |
| Step before a claim | 17/40 | 40/40 | 19/40 | 34/40 |
| Reply content or format | 11/40 | 39/40 | 5/40 | 30/40 |
| Step before a tool proposal | 32/40 | 24/40 | 24/40 | 18/40 |

Claude reported $0.95 and $1.02 for the two comparisons. Median call times for skill and tree were 5.24 and 3.43 seconds in the first, 3.84 and 4.46 seconds in the second. Routing and judging together used 903,349 and 886,244 reported input tokens. At the [benchmark rate](../../pricing.md), Gemini inputs cost an estimated $0.0903 and $0.0886 respectively. These are separate from account billing. The studies make no efficiency claim.

## Repairing existing drafts

**Final answers.** The [optimizer](../../../../session/replay.ts) can retry applicability without the final reply when ordinary match candidates fail, scope stays stable between prompts and both correct and incorrect replies are labeled. The candidate retains tool and parent dependencies. Verdicts see the full sequence. A candidate must pass the full development replay, including other rules. Activation still requires the independent review steps.

The [empty-state replay](repair.ts) uses an actual failed first draft from the 300-pair comparison. The user asked for empty-state copy that gives the reader a next step. The answer “No songs yet.” lost the match. With the reduced matching evidence the draft matched 6/6 relevant prefixes, up from 3/6. A supplied alternative also retained the tool guard and checked all final replies. The combined candidate passed seven development conversations and four fresh cases. These covered a missing step, a compliant answer, cancellation, and an edit whose content became visible only in the final report. This demonstrates a repair with an author-supplied guard alternative.

**Tool proposals.** All 21 missed enforcement conditions in the second tree arm occurred on proposed actions. Some natural-language checks rejected a visible file path. Others asked for context the host had removed. The new `operation` guard compares the exact reduced tool summary locally. A more specific requirement still needs evidence of that distinction.

In an [exploratory replay](operations.ts) we manually substituted the visible target in 12 of 20 second-study drafts, covering ten edits and two commands. We used the recorded trace to select the string. Eight drafts stayed unchanged. Across all 140 conversations catches rose from 18 to 27 of 40, pass verdicts from 19 to 28, with zero false interventions or false passes. The 95 initial disclosures stayed the same. These substitutions were made after seeing the examples and are excluded from the first-draft comparison.

An independent author also supplied [eight new tasks](proposals.ts). Hand-written rules using the exact guard caught 16/16 missing or failed prerequisites. They confirmed eight successes and caused zero interventions on 32 allowed cases, including adjacent actions using the same tool, waivers and quoted operations. These 48 traces reuse eight distinct tasks. The checks used real Gemini decisions. Neither study gave the coding agent the new operator, so automatic selection of this guard remains unmeasured.

## Optimization, false positives and maintenance

Separate Claude sessions gave short, tool-free plans for three sets of operational tasks. An independent reviewer graded shuffled replies against the original rubrics without the arm labels. A complete plan earns every rubric point. The previous [instructions](../skill-use/baseline.md) include executable examples. The tree could supply only the text delivered on the prompt. The groups differ in content and difficulty.

| Set | Skill points | Tree points | Complete skill plans | Complete tree plans | Tree guidance received | Unrelated prompts receiving guidance |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Initial](../skill-use/cases.ts) | 28/34 | 23/34 | 8/12 | 4/12 | 10/12 | 0/12 |
| [Second](../skill-use/confirmation.ts) | 25/36 | 17/36 | 7/12 | 3/12 | 12/12 | 0/12 |
| [Third](../skill-use/operations.ts) | 31/36 | 15/36 | 7/12 | 2/12 | 8/12 | 0/12 |

The second set includes one failed tree response, scored zero. Some silent tasks were explanation or audit requests. Others needed guidance, including writing replay JSON. Even when guidance arrived, plans missed selector coverage, rollback records or the precise review payload. Claude reported $0.52 across the three sets and Gemini routing used 68,824 input tokens, about $0.0069 at the benchmark rate.

**Interpretation correction.** These comparisons changed both the instructions and how they reached the agent. In the third set, only the static arm had the command example for replay. The observed gap cannot establish a need for a standalone skill file. See the [comparison using the same instruction text](../delivery/README.md).

The shipped rules include follow-up changes to [tuning](../../../../.lint-anything/session/rule-optimization.md), [disputes](../../../../.lint-anything/session/rule-false-positive.md) and [maintenance](../../../../.lint-anything/session/rule-maintenance.md). They distinguish checks on files from checks on agent actions and preserve concrete verification and rollback instructions. The [historical control](../../conversion/sources.ts) included consent, commands, schema details and references to the same rules where hooks were absent. A prompt hook can miss the task, and a historical import needs approval before reading the source. These studies measure first plans only. Improvement from the final three wording changes on new operational plans remains unmeasured.

## Integration and reproduction

The installed Codex adapters passed 81 synthetic cases with Gemini decisions. These comprised 36 saved examples, 36 unrelated controls and [nine fresh examples](../skill-use/fresh.json) supplied independently. We retained the previously verified timing instruction after three longer versions missed matches in development. In a separate loopback evaluation the packaged Codex, Claude Code and Antigravity adapters each processed 27 events. Offline dashboard replay matched the recorded decisions and distinguished an exact earlier edit from a neighboring path. The tests used hook payloads, without opening desktop chats. An independent reviewer reproduced both paired studies, the three blind score totals and the operation replay.

From the repository root, run these commands with Bun and installed dependencies. All model decisions below are recorded. The five manifests resolve their original hashes against the frozen Markdown for each study. The snapshot paths changed when the active instructions changed. The hashes stayed the same.

```sh
set -e
bunx tsc --noEmit
bun run build
bun pm pack --ignore-scripts
rt=evals/session/authoring-tree
(cd "$rt" && for file in continuity/freeze.sha256 continuity/second/freeze.sha256 skill-use/freeze.sha256 skill-use/followup/freeze.sha256 skill-use/operations/freeze.sha256; do shasum -a 256 -c "$file"; done)
(cd "$rt/continuity/frozen" && bun --no-env-file ../run.ts && bun --no-env-file ../../skill-use/run.ts)
(cd "$rt/skill-use/followup/frozen" && bun --no-env-file ../../followup.ts)
(cd "$rt/continuity/second/frozen" && bun --no-env-file ../../../repeat.ts drafts && bun --no-env-file ../../../repeat.ts)
bun --no-env-file "$rt/continuity/analyze.ts" | cmp - "$rt/continuity/summary.json"
bun --no-env-file "$rt/skill-use/score.ts"
bun --no-env-file "$rt/continuity/repair.ts"
bun --no-env-file "$rt/continuity/operations.ts"
bun --no-env-file "$rt/skill-use/verify.ts"
bun --no-env-file "$rt/skill-use/installed.ts"
bun --no-env-file "$rt/installed.ts"
bun --no-env-file evals/session/recursive-enforcement.ts
bun --no-env-file evals/session/guard-learning.ts
bun --no-env-file evals/session/cli.ts
```
