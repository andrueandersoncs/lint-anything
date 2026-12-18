# Can the rule tree deliver the same operational instructions?

December 18, 2026 · AC 2.1, 3.2 and 3.5

The short answer is yes for most prompts in this pilot. **Automatic selection delivered the required text on 11 of 12 tasks.** The one miss occurred when the human asked how to verify or roll back a rule that had just been activated.

## Why repeat the comparison?

The earlier [15/36 versus 31/36 result](../continuity/README.md#optimization-false-positives-and-maintenance) mixed two changes. The [static prompt](../skill-use/baseline.md) included 12,234 characters, including concrete commands and schemas. On eight tasks the tree supplied one instruction of 799–912 characters including the hook header. On four it supplied none. Neither agent could look up a missing detail.

On the [suite task](../skill-use/operations.ts), the selected [instruction](../continuity/second/frozen/.lint-anything/session/rule-false-positive.md) said to replay the earlier suite and both controls. It omitted the invocation and the requirement to supply all suites together. The [agent](../skill-use/operations/authors.json) used a placeholder with invented flags. Other errors involved applying available information. One agent proposed three more revisions after two attempts despite receiving the limit of three revisions. Those results show how much can be lost in a summary. They cannot settle where the instructions belong.

## One source for both methods

We committed the [protocol](protocol.md), [Markdown](static/SKILL.md), [independent tasks](holdout.ts), [runner](run.ts) and [input digests](freeze.sha256) before authoring. The Markdown covers four workflows adapted from the product's skill and references. Each section fits in one rule, including the commands and field names. The tree is a temporary parent and four children. Every child uses a verbatim section as its body. No task ID or required section label enters matching. The runner checks for partial or altered content.

- **Full text** gives the entire four-section body to Claude Code on every task. This assumes successful skill loading.
- **Automatic** uses the production assessment engine with Gemini Decision 2. The evaluator takes the guidance from the Claude prompt response and passes only those sections. Misses and extra sections stay in the comparison.

Both conditions use the same system prompt channel, task, wrapper and convention for the installed directory. Claude Code 2.1.347 with claude-sonnet-5-5 produced two isolated first plans per task. The tool-free authoring harness prevented retrieval of the other text. The reviewer received [shuffled plans](blind.json) and three binary criteria per task, without assignments. A second reviewer verified the hashes, prompt inputs and [grades](grades.json). All 24 responses count, including three over the requested 160 words by whitespace count.

| Result | Full text | Automatic |
| --- | ---: | ---: |
| Rubric points | 30/36 | 28/36 |
| Plans satisfying every criterion | 7/12 | 6/12 |
| Required sections supplied | 12/12 | 11/12 |
| Additional sections beyond the minimum | 36 | 4 |
| Instruction characters across tasks, excluding shared wrapper | 78,672 | 23,806 |
| Claude reported input tokens | 34,818 | 17,279 |
| Claude reported cost | $0.0936 | $0.0903 |

The tree sent zero instructions on 12 unrelated controls. There were no author calls for controls. On three file tasks and one session refactor the tree sent an extra section. An extra section can be related yet unnecessary for the rubric. Automatic delivery used 69.7% fewer instruction characters. Gemini made 42 requests with 36,978 reported input tokens across the 24 task and control prompts, about $0.0037 at the [benchmark rate](../../pricing.md). This study cannot establish a cost advantage.

## What still went wrong?

- **Selection.** On the rollback task the tree sent nothing. The plan omitted the root scan and preservation of unrelated fixes. It scored 0/3 against 2/3. Across the other 11 tasks each method scored 28/33. This subset is descriptive and was identified after scoring. The full result includes every task.
- **Applying examples.** Both authors copied the illustrative filename `earlier.json` into a replay command for a task that supplied no such file. On a different replay task the tree plan correctly combined three files in one invocation.
- **Shared omissions.** The rubric for retention required the checkout's private cache. The shared section said only “local cache”. Both answers lost that point. The shared review section said to record a rollback without specifying the review record as the destination. The shipped reference has more detail.

The tasks differ from the previous study. Comparing 28/36 directly with the previous 15/36 cannot measure improvement. Twelve tasks do not establish equivalence, optimality or complete skill replacement. This pilot isolates the delivery of four sections. It leaves native skill discovery, longer multi-turn work, actual helper execution and the full product corpus open. No real historical data was read and none of these experimental rules were activated.

## Offline reproduction

From the repository root with dependencies installed, use the following commands. They check the assigned contexts against the stored responses, verify the blind mapping and print scores.

```sh
cd evals/session/authoring-tree/delivery
shasum -a 256 -c freeze.sha256
bun --no-env-file run.ts
bun --no-env-file score.ts
```
