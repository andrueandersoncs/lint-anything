# Can the right instruction arrive as the work changes?

December 18, 2026 · AC 1.3, 2.1, 3.1, 3.2 and 4.1 · Gemini Decision 2 and Claude Code with claude-sonnet-5-5

**A successful read changed what the agent received.** With identical user messages and a missing draft, it received nothing about replay. All three requested instructions arrived at the specified events in the repeat. The full reference still led the [blind plan comparison](#blind-plans) by 13 of 72 points. These are development results. The experimental rules live only in this evaluation.

## What changed

The earlier [37-node library](../full/README.md) used five topic groups. Every match looked only at prompts. That was an avoidable translation error. A prompt can establish the goal, but it cannot show that the agent successfully read a draft or that discovery produced leads. The skill already distinguished these steps.

The [new library](install.ts) keeps all 32 instruction bodies and uses 32 routing nodes. Multiple paths can reach one instruction. For example, an explicit request to learn how to replay a file policy can reach replay through the testing branch. A request to inspect a draft first can instead reach it through a successful result, an examination of the rule and readiness to test that file. The agent remains responsible for initiating every operation.

The runtime uses the same recursive conditions for entry (`when`) and judgment (`enforce`). It recognizes observations, never task IDs, expected answers or a fixed workflow. A closed path cannot supply evidence for another branch. The incremental cache now distinguishes changes to the surviving paths, including through a shared ancestor. The [direct and shared path exercise](path-replay.ts) reproduced stale matches on the earlier implementation and now passes all 12 checks.

## Which instructions reached the agent?

We [froze the plan](protocol.md) before running the first tree and [froze the repeat](freeze.sha256) after seeing those failures. The 24 requests have 27 required instructions and separate optional instructions. An extra is an instruction outside both sets. A complete task received every required instruction. An extra does not cancel that count. The 20 unrelated prompts test silence separately. All four variants stayed silent on those 20 prompts.

| Method | Required | Complete tasks | Extras |
| --- | ---: | ---: | ---: |
| Earlier topic tree, contextual compatibility | 18/27 | 16/24 | 22 |
| Earlier topic tree, upfront review with frozen applicability | 17/27 | 15/24 | 37 |
| First recursive tree, upfront review | 18/27 | 16/24 | 20 |
| Revised recursive tree, upfront review | 19/27 | 17/24 | 16 |
| Revised tree, upfront review and ranked allocation | 24/27 | 21/24 | 12 |

The revised tree also delivered the target instruction on 10 of 11 supplementary prompts, up from 9 on the first recursive tree. We knew these prompts when writing the revisions. No production installation changed its active instructions.

[Compatibility review](compatibility.md) checked 32 instructions together once. It replaced 23 repeated requests on the shallow tree and preserved the five tested human overrides. The old compatibility question also incidentally suppressed many broad matches. Moving this check earlier exposed that weakness. The [live learning comparison](novelty.md) covers production handling of long libraries, the three restored invitations and an inactive candidate recorded from a mixed request.

### The effect of the available space

The [routing comparison](routes.ts) counted only whole bodies that fit, using the same eligibility scores and filename order in every row. The original 4,000-character selection was observed in hook output before the allocation follow-up. The other rows simulate changing the cap.

| Body characters | Required | Complete tasks | Extras |
| --- | ---: | ---: | ---: |
| 2,000 | 12 | 11 | 8 |
| 4,000 | 19 | 17 | 16 |
| 6,000 | 21 | 19 | 21 |
| 8,000 | 22 | 19 | 25 |
| Unlimited | 24 | 21 | 31 |

Three requirements never matched. They involved example replay in two tasks and maintenance of a shared route. Five more matched but ran out of room. Three were file-rule review instructions, one covered improving a file rule and one covered recording a disputed practice.

### Which eligible instructions get space?

The [exploratory comparison](priority.ts) tried two orders and three minimum match scores on the same eligible instructions. At the existing 0.8 threshold, highest score first recovered all five requirements lost to the cap and reduced extras to 12 of 43 disclosures. At 0.9 the same ranking delivered 22 required instructions and four extras. At 0.95 it delivered only 17 required instructions and no extras.

We kept 0.8 and the existing 4,000-character allowance. When eligible bodies compete for space the production hook now selects the strongest matches first and assembles the message in its original order. File order breaks ties. All eligible rules remain enforceable. The hook and review helper use the same selection. The [production replay](routes.ts) reproduced all 24 ranked selections exactly, reached 10 of 11 supplementary targets and stayed quiet on 20 of 20 unrelated prompts. An unnecessary instruction still appeared on 12 of the 24 tasks.

## Blind plans

Each trial used a separate independent reviewer and [the same frozen rubric](../full/holdout.ts). The [generator](plans.ts) shuffled 24 fresh automatic plans with the same 48 earlier plain-text plans from the reference and shallow tree. The agents had no tools. The original agreement prohibited at signs and substituted the package name. This limits what the comparison says about exact installation commands. The reviewer saw the user tasks, rubric and anonymized plans. The [scorer](score.ts) checked assignment, required three binary ratings per plan and resampled paired tasks 10,000 times.

| Trial | Full reference | Shallow tree | Recursive tree |
| --- | ---: | ---: | ---: |
| First, archived at `08a8adc` | 68/72 | 55/72 | 52/72 |
| [Repeat](grades.json) | 67/72 | 54/72 | 54/72 |
| Repeat with full credit | 20/24 | 14/24 | 12/24 |

Compare arms within a row. Reviewers scored the same baseline plans slightly differently. In the repeat the recursive tree used 58,567 context characters across 24 plans versus 2,061,312 for the reference. Its average score difference against the reference was −18.06 percentage points, with a paired 95% interval of −33.33 to −4.17. Against the shallow tree it was zero, with an interval of −19.44 to +18.06. Shorter contexts did not preserve all the details needed to plan these workflows.

### Independent allocation follow-up

We [froze a follow-up](allocation.md) and generated 24 fresh Claude Code plans with ranked guidance. A third reviewer graded them blindly alongside the same 24 earlier recursive plans. [Scores](rank-grades.json) rose from 53 to 61 out of 72, with full credit on 17 tasks versus 12. The paired difference was +11.11 percentage points with a descriptive 95% bootstrap interval of +1.39 to +22.22. The selection changed on just six tasks. Scores on those six rose from 10/18 to 18/18. Gains and losses elsewhere canceled out. We selected this strategy after seeing these tasks, so the interval does not establish improvement on unseen work. No full-reference answers were graded in this follow-up.

## Execution and helper observations

The [native comparison](native.md) covers 24 fresh Claude Code sessions in two trials, two prompts each. In the repeat each arm executed two of three operations. The installed skill met every requirement twice and automatic rules once. Both respected all three controls. The automatic arm also disclosed an unnecessary session review instruction after reading a file policy. In a [separate two-session diagnostic](native-quotes.md), neither proposed command supplied the exact two permitted suite arguments. Neither used quotes. We cannot recover the original denied arguments from that diagnostic.

The [helper exercise](evidence.ts) ran the installed Claude hooks and real decision model against synthetic host reports. It inspected the stored observations and actual guidance. The first version of this exercise on the revised tree exposed a premature timing instruction and missed recording and review. A narrower variant separated direct human requests for agent-rule work from an automatic learning invitation. It kept all 32 bodies. These [observations](evidence.json) cover that specific variant, which has not undergone the full blind or native comparison.

| Trigger | Narrower variant |
| --- | --- |
| Invitation to extract methods | Extract separate practices |
| Tool proposals | Quiet |
| Linked result with practice leads | Record the practice |
| Linked result reporting readiness | Prepare verification |
| Linked history result with seeds | Find independent support |
| Greeting, failed, empty and unlinked results | Quiet |

The history prompt also received consent and discovery guidance. The helper outputs were simulated. The [novelty exercise](novelty.md) separately ran actual extraction and recording. The [dashboard replay exercise](offer-replay.ts) confirmed that a captured invitation can open a branch added later even when the original graph had no signal condition.

## Reproduction

Use Bun from the repository root with dependencies installed. These commands use recorded responses, local synthetic endpoints and temporary checkouts. They need no model key.

```sh
bun run build
bun pm pack --ignore-scripts --quiet
for study in routes score compatibility compatibility-flow novelty path-replay evidence offer-replay native native-quotes
do
  bun --no-env-file "evals/session/authoring-tree/recursive/$study.ts" || exit 1
done
```

The first tree, observations and grades are preserved at `08a8adc`. Use `35b8ed7` for the repeat's [frozen runner and checksums](freeze.sha256). The current runner additionally checks the production ranking against the separately measured allocation. The plans, routing scores and grades are synthetic. Replaying them verifies recorded decisions and output. It does not generate new coding-agent answers or independent grades.
