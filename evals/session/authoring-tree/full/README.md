# Can automatic rules replace the entire lint-anything skill?

December 18, 2026 · [Product design](../../../../docs/design.md) · [Initial four-section comparison](../delivery/README.md)

**The instructions transferred more reliably than they arrived.** On 24 tasks, Claude Code earned 66 of 72 points with the full reference, 65 with every translated instruction, and 53 when Gemini Decision 2 chose the instructions. The automatic version succeeded in running each of the three tested commands at least once without the skill files. A separate hook trial found a regression in learning itself. Keep the installed skill available while addressing delivery.

## What changed

We translated operational knowledge from [SKILL.md](../../../../skills/lint-anything/SKILL.md), seven linked references and two examples into [five conditions and 32 ordinary Markdown instructions](rules). Each instruction has an applicability condition, a body and observable violation and compliance criteria. The five branches cover using the product, authoring project checks, verifying them, learning agent practices and learning from history. Several can apply together. The translation condenses examples and background. It does not reproduce every variant verbatim.

The original reference, every translated body together and the automatically selected bodies give three distinct comparisons. The middle condition isolates the effect of the rewrite. The automatic condition uses the production assessment engine and Claude prompt response, checks exact delivery against the rule bodies and gives no fallback. The original first-plan condition assumes all files were already read. Real skill loading is tested separately. Only synthetic material entered the trial. No user project received these rules.

## Independent plans

[Protocol](protocol.md) · [Input hashes](freeze.sha256) · [Tasks](holdout.ts) · [Scorer](score.ts)

An independent author supplied 24 requests across 14 topics with three binary criteria each and 20 unrelated prompts. The runner used isolated tool-free Claude Code sessions with claude-sonnet-5-5. Each task received all three treatments in balanced order. Reviewers graded shuffled responses without treatment labels, using one grader per study. Each first answer counted. A request for 180 words was advisory. The first study exceeded that count on 20 answers and the repeat on 58, counting whitespace-separated words.

| Instructions | First study points | Rejected responses | Plain-text points | Complete plain-text plans | Plain-text agent input tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original skill and references | 55/72 | 4 | 66/72 | 19/24 | 725,800 |
| All translated bodies | 49/72 | 7 | 65/72 | 17/24 | 342,025 |
| Automatic delivery | 35/72 | 8 | 53/72 | 13/24 | 39,945 |

The [first study](grades.json) scored 19 unusable responses as zero. The existing harness discards both unusable JSON and screened content. We cannot recover individual causes. The [plain-text repeat](plain.md) generated 72 fresh answers on the **same tasks** with identical instruction digests. All were [graded](plain-grades.json). The original contract forbade at signs. The repeat also normalized the public package name, obscuring one installation criterion. All three lost that point. Crediting it equally leaves paired differences unchanged. The separate supplement preserves exact package spelling.

The plain-text difference between all translated instructions and the original was −1.39 percentage points with a 95% paired bootstrap interval of −9.72 to +8.33. Automatic delivery versus all translated instructions was −16.67 points (−31.94 to −4.17). We resampled whole tasks together 10,000 times. These small synthetic samples and single judgments cannot establish equivalence, optimality or general user performance.

## What the matcher lost

A separate reviewer, blind to the outputs, identified [required and optional instructions](expected.json) after the first trial. Across all 24 tasks the [production route](deliveries.json) supplied 18 of 27 required instructions. It supplied all required instructions on 16 tasks. On those 16 the plain-text scores were 43/48 with the original, 44/48 with every instruction and 45/48 with automatic guidance. On the other eight they were 23/24, 21/24 and 8/24. This split is exploratory. The groups can differ in difficulty.

[Replaying the nine omissions](omissions.ts) shows where to intervene.

| Stage | Misses | Examples |
| --- | ---: | --- |
| Initial applicability | 2 | Starting from a project shortlist and extracting two methods from a live request |
| Compatibility with the user and other matched instructions | 4 | Explaining warnings, optimizing a disputed rule, recording a contradiction and checking historical support |
| 4,000-character guidance budget | 3 | Replay during a dispute and two reviews for project rules |

For example, when two practices were requested, the agent got drafting and timing instructions. It proposed writing a rule directly and missed the extraction and recording calls. The automatic plan scored 0/3. With the exact operational steps available, both other plans scored 3/3. The history example similarly missed the corroboration command. See [shuffled responses](plain-blind.json) and [grades](plain-grades.json).

### Can shorter questions or stricter selection help?

[Follow-up methods](conditions.md) · [Routing analysis](routing.ts)

| Matching question | Required supplied | Fully covered tasks | Extra instructions sent | Prompts with extras | Unrelated prompts disturbed | Gemini requests | Reported input tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Production | 18/27 | 16/24 | 22/51 | 17/24 | 0/20 | 103 | 407,799 |
| Omit the instruction from the match question | 18/27 | 16/24 | 25/51 | 16/24 | 0/20 | 91 | 222,841 |
| Ask explicitly about the current procedure | 17/27 | 15/24 | 11/32 | 9/24 | 0/20 | 107 | 419,564 |

Extra means absent from both the required and acceptable lists. An instruction can be irrelevant on an otherwise relevant request. The focused wording halved extra instructions and lost one required instruction. The shorter question saved model input without increasing coverage. Neither change is enabled in production. Decision-model input is separate from coding-agent usage. Fully preloading the skill on each plan exaggerates the cost of a real on-demand skill.

## Coverage supplement

The first relevance map required 22 of the 32 leaves. An independent author wrote [eleven more tasks](supplement/tasks.ts), one per remaining procedure and one installation check. We [froze the supplement](supplement/protocol.md) before running it. Another blind reviewer [scored all 33 first answers](supplement/grades.json). The requested length was exceeded by 32. Keep these results separate because the request format changed and this set deliberately targeted coverage gaps.

| Instructions | Points | Complete plans |
| --- | ---: | ---: |
| Original skill and references | 30/33 | 8/11 |
| All translated bodies | 31/33 | 9/11 |
| Automatic delivery | 27/33 | 7/11 |

The [hook delivered](supplement/sent.json) nine of eleven target instructions. All three approaches earned 25/27 on those nine, including 3/3 for the exact scoped installation command. The two silent cases concerned a temporary exception and consolidating overlapping checks. Automatic guidance earned 1/3 on each. Every instruction now has at least one task that calls for it. This does not establish that every instruction arrived, every branch is verified, or that a plan executes successfully.

## Actual execution and live learning

- **[Fourteen Claude Code sessions](native.md)** exercised a real skill load or a native prompt hook in isolated installations. The automatic agent successfully ran replay, scoring and a project scan across the two trials. Counting delivery, inspection before execution, correct results and no denials, it passed 2/6 operational cases against 3/6 with the skill. Both arithmetic controls stayed quiet. One scan missed the delivery threshold. Both automatic scoring runs lacked confirmed prior selector inspection. Project item scores came from a deterministic fixture. This tested prompt delivery and tool execution without later intervention. These were CLI sessions, separate from desktop coverage.
- **[Registered Codex hook trials](signal-fix.md)** exposed a regression when the entire instruction tree was installed. A scoped package path looked like an email to the learning screen. The full bodies also exceeded the size limit for comparing a compound request to existing knowledge. Splitting the command path and summarizing only the compound comparison restored 3/3 invitations. A simulated follow-up supplied all required operational steps on 2/3. No real user history was imported. This tested a packaged hook using synthetic inputs, without a live Codex agent.
- **[Installation](../../../../setup.js)** still links the skill. The [prompt handler](../../../../learning/prompt.ts), [learning invitations](../../../../session/learning.ts) and [maintenance](../../../../session/maintenance.ts) refer to it. They can provide information the user's words alone never contained. The rule library here remains experimental. Its file review example also needs a correction before deployment. Cite a supporting guide only for candidate promotion. The helper can send the entire guide to the model. Screen it first and retain any conflicting instruction, as required by the [learning reference](../../../../skills/lint-anything/references/learning.md).

## Next acceptance test

Before removing the skill, test short, stage-specific instructions on fresh workflows. A trusted hook should supply the current stage independently of the user's phrasing. For example, a live invitation needs extraction instructions first. A returned lead then needs its recording schema. Reserve room for essential commands and permissions, retain conflict checks and verify both silence and relevance. Test multi-turn execution, fresh installation, upgrade, unavailable hooks, learning from corrections and history, and duplicate prevention across all supported hosts. The provisional summaries could hide an existing obligation. No change to the production matcher, installer or CLI follows from these measurements.

## Reproduce from the repository root

Use the recorded answers with Bun and the local package archive. The CLI comparison creates that archive as part of the check. The native runners verify saved agent observations and replay the installed hooks. They do not start new coding sessions in this mode.

```sh
bunx tsc --noEmit
bun run build
bun --no-env-file evals/session/cli.ts
d=evals/session/authoring-tree/full
(cd "$d" && shasum -a 256 -c freeze.sha256 && shasum -a 256 -c supplement/freeze.sha256)
for step in run plain supplement/run score omissions conditions signals signal-fix native native-followup
do
  bun --no-env-file "$d/$step.ts" || exit 1
done
bun --no-env-file "$d/conditions.ts" focused
bun --no-env-file "$d/routing.ts"
```

The [first-plan runner](run.ts) and [repeat](plain.ts) check the original inputs. [Routing](routing.ts) requires the saved experimental variants. [Raw plans](authors.json) and [repeat plans](plain.json) include assignment and usage. Keep the blind reviewers separate from these files. To collect new live data use a fresh experimental copy, separate output files and the documented protocols. Live runs use Gemini Decision 2 and an authenticated Claude Code installation and can incur charges.
