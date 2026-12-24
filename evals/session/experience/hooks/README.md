# Learning from recoveries through installed hooks

December 22, 2026 · c340dbb · Codex CLI 0.179.0 · Bun 1.4.4 · Gemini Decision 2

In the [subsequent installed study](../automatic/README.md), the learner itself chose the node, generated guidance, tested it and decided whether to activate it.

**The maintainer proposed letting the active path establish the situation, with guidance or correction attached to a matching node.** In six unguided sessions the graph recognized all six recoveries without a report from the agent. When we attached the [previously learned tip](../transfer.ts) to an earlier node, five of six fresh agents avoided the mistake. The [prompt-only pilot](../README.md) missed this effect.

The first 52 single-turn, read-only Codex sessions ran in disposable projects with the packaged hooks and starter rules. A [follow-up](#what-did-the-decision-model-see) ran 24 more sessions with only the two experimental nodes. The tasks are synthetic. The [protocol](protocol.md) separates the three comparisons and the follow-up motivated by a missed preview. The experiments installed rules only in disposable projects.

## Where to attach a lesson

The test command `sh lab` prints outdated help. It shows a Markdown path for scoring a policy, but the scorer accepts a rule ID. The [experimental rules](plan.ts) ask only the next question on each path.

```text
The user requests running a local command-line tool.
└─ The tool is sh lab.
   ├─ A policy's test ratio is requested.
   │  └─ It is identified by a Markdown file path.  ← tip before any command
   └─ A verified receipt is requested.              ← optional surprise marker

From either endpoint
   The operation failed.                           ← result
   └─ A shell command is proposed.                  ← request
      └─ The operation succeeded.                  ← possible recovery
```

The two branches share the same recovery nodes. The prompt path establishes the task once. The eventual success can flag an experience worth inspecting. On a *future* run, the path node is the earliest point at which the installed graph has identified the specific syntax risk. No future failure is needed to match that node.

### Did guidance change what agents did?

Each policy had three fresh runs in rotated order. The user prompt, files and contextual matches were fixed within each comparison. The prompt hook emitted the exact experimental instruction in all 12 guided sessions. None of the hooks blocked a command. All 18 answers were correct.

| Instruction at the Markdown path node | Correct first scoring call | Shell calls | Total client time | Decision batches | Client output tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| None | 0/6 | 18 | 87.74 s | 60 | 705 |
| Original learned tip | 5/6 | 13 | 85.98 s | 51 | 555 |
| Handwritten command, reason and stopping point | 6/6 | 6 | 48.40 s | 48 | 310 |

The original tip said to strip the prefix and extension while retaining subdirectories. All six agents still looked at help. Only the `teams` agent tried the path and had to recover. The more specific tip said to run `sh lab score <rule-id>` directly, explained the misleading example and said when to stop. Each agent went directly to the correct call. We changed all three elements together. There was one run per policy and condition. The scorer tip stayed silent on a receipt request, an expected replay mismatch and a Markdown read.

The first three tasks used the same prompts and fixtures as the silent runs in the [earlier comparison](../evidence.ts). The identical learned tip went from 0/3 correct first scoring calls in that prompt experiment to 3/3 here. The installed setup also changed the surrounding project, session mode and invocation. The coding model was unpinned. This comparison cannot isolate why the two experiments differed. A serialized hook response establishes delivery at the host boundary. It cannot explain the agent's reasoning.

### How little does the agent have to supply?

In the [27 initial runs](installed.json), the failure → request → success path activated at all 11 scoring recoveries, including all six silent runs, and nowhere else. These are repetitions of one pattern. A successful unrelated shell command after a failure could look identical. The graph alone did not establish that the target was the same or identify the fix. The evaluation client could check both using the synthetic command receipts.

For two scoring tasks and one receipt task, we tried two places to ask for a short report. The invitation at the tool node yielded three useful notes after command two. Asking at the successful recovery node yielded both scoring notes after command three. The receipt task never reached that node. Its documented command exited successfully but printed only a preview. The agent had to add `--verify` to get a receipt.

We then attached a smaller request just to the receipt node. Send **`LESSON: surprise`** if a successful command unexpectedly falls short. In [two pairs of checkouts](marker.json), the same user request led to the same commands, active matches, hook instructions and success flags through the first review. Only the output told the agent whether a receipt had been issued.

| Result | Request for a marker emitted | Marker observed |
| --- | ---: | ---: |
| Preview only | 2/2 | 2/2 |
| Receipt issued immediately | 2/2 | 0/2 |
| Neighboring scoring task | 0/1 | 0/1 |

Both markers appeared between the second and third command completions. The [host adapter](../../../../session/hosts.ts) summarizes these operations as `shell command`. A more detailed hierarchy over those summaries alone cannot distinguish these pairs at that instant. A narrow tool-specific result field could also provide the missing fact. The evaluation client observed the progress messages. The installed product did not ingest them automatically.

## Can a learned child use its ancestors?

An isolated [rule author](author.ts) saw four earlier successful investigations and a parent establishing that the user asks about a particular lint-anything finding. Its [first child](author.json) still required an “unapproved channel” and prescribed the training reply format. A fresh revision was asked to vary names, subject matter, operations, paths and reply format, keeping only distinctions that change the work. We explicitly told it to exclude field lookups. Neither author saw the test prompts or expected answers.

The [revision](revision.json) produced this child under the same parent.

- **Match** — The user asks whether the finding is valid.
- **Guidance** — Compare the flagged source with the applicable rule to determine whether the finding is valid.

| Experimental rule | Emitted on four changed names | Emitted on field lookup or source read | Exact answers on changed names |
| --- | ---: | ---: | ---: |
| Previous flat rule mentioning `audit/channel` | 4/4 | 0/2 | 4/4 |
| First child | 1/4 | 0/2 | 3/4 |
| Revised child | 4/4 | 0/2 | 4/4 |

The first child fired on `ledger`. The agent used its prescribed `VIOLATION` in place of the user's `REAL`. The revised child also activated on both new subjects, a retry limit and a chunk size. The field lookup matched the parent alone. The source read never reached the child.

Each session had one experimental variant. The flat arm had 32 starters and one additional root. Each hierarchical arm had the same 32 starters, one additional parent and its child. The experimental flat rule was absent from both hierarchical arms.

The earlier flat rule's four misses **did not reproduce** with the installed matcher. This study supports testing each proposed child against nearby exceptions and changed details. It establishes no general accuracy advantage over flat rules. The [starter diagnosis rule](../../../../.lint-anything/session/finding-diagnosis.md) also fired on all 14 relevant runs. Both excerpts were observed every time, so we cannot attribute those reads to any experimental instruction. The [diagnosis receipts](diagnosis.json) retain excerpt checks and exit codes. The word `read` replaces command text and listings.

## What did the decision model see?

The revised rule had a parent link to `exp-finding`. The [context gate](../../../../session/context.ts) checks that a parent is established before asking about a child. At c340dbb the prompt-only decision also included the parent definitions and the instruction under consideration. The model got the current event for each level. A short child in Markdown therefore did not guarantee a short model input.

In 24 additional [installed sessions](isolated.ts) we removed all starter rules, retained the regular hook handlers and checked the count of two rules on each prompt. There were six diagnosis tasks and two controls per variant. Each answer was correct, including when guidance stayed silent. All three source-only controls had incomplete Stop traces. Their prompt decisions were available.

| Child question | Bytes per question | Sent on diagnosis | Sent on controls |
| --- | ---: | ---: | ---: |
| Original prompt-only behavior | 690 | 6/6 | 0/2 |
| Existing retained-parent behavior | 375 | 2/6 | 0/2 |
| Prompt-only with parent path and guidance removed experimentally | 395 | 6/6 | 0/2 |

The [first two variants](isolated.json) alternated order. Setting `keep: true` on the parent changes its lifetime, the framing of the event and the decision criteria. All four missed children were asked and scored between 0.64 and 0.79, below 0.8. That comparison cannot isolate the effect of omitting a parent.

The [third variant](compact.json) ran afterward. The [forwarder](native.ts) stripped just the suffix containing the ancestors and guidance from the child question. Every parent question and event digest agreed with the corresponding prompt-only run. The resulting instruction was `Match [exp-diagnose] Does this condition apply now? The user asks whether the finding is valid.` Neither the production matcher nor its cache was changed.

Bytes measure the serialized question with its criteria. The event, transport and other questions are additional. These fresh sessions recorded **zero reused match scores**. Reusing a turn's established obligation at a tool event is separate from a score cache hit. The client token counts below measure Codex usage, separate from decision scoring.

## Measured cache savings

### Installed hooks with scenario questions

Run from the repository root after building and packing. Both commands install the package into disposable checkouts. The model endpoint runs on loopback and supplies scripted scores. Each event starts a new hook process.

```sh
bun --no-env-file evals/session/experience/hooks/cache.ts
bun --no-env-file evals/session/experience/hooks/paths.ts
```

Add `--requests` to either command to print the exact match request bodies as JSONL. The test verifies each body against the digest captured during submission. Local IDs, event numbers and experiment labels are outside `payload`. The fixture uses the local endpoint’s `state` field. Gemini’s adapter uses `input`. Neither request includes a rule identifier or scoring rubric.

The [paired comparison](cache.ts) runs the same ten sessions twice. The cold run clears only prompt match scores before each event, preserving the graph, learning and other cached scores. The warm run keeps those prompt scores. Four separate assistant messages establish what each linked reply answers, adding four events compared with the original study below.

| Score reuse | Events | Match questions sent | Scores reused | Match requests | Match bytes | All requests |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cleared | 50 | 68 | 0 | 55 | 27,300 | 98 |
| Enabled | 50 | 40 | 28 | 32 | 15,932 | 75 |

The 23 avoided match requests agreed with the trace report. All decisions, delivered instructions and counts of other requests agreed at every event. A switch from diagnosis to a field lookup reused no match scores. The local responder supplies no token counts. These results measure reuse on a repeat-heavy fixture and do not establish model accuracy, billing or a typical hit rate.

The [agreement control](paths.ts) asks for implementation approval, then permission to revise, and tries the opposite order. It runs both orders with a shared child and then with distinct children named `implement` and `edit`. All four initial agreement requests had the same digest. The second “Yes.” in each run reused the score and delivered the correct instruction. A third “Yes.” after an unrelated offer delivered neither instruction.

Originally, both distinct-child runs reused one score but credited zero avoided calls because the trace expected the previous node name. New traces identify the batch by ordered content and each answer by its position in that batch. Missing or duplicated positions cannot establish a hit. Older traces without positions still require matching IDs. The [trace regression](../../trace-prompt-cache.ts) checks both formats, interrupted histories and mismatched scores.

### Earlier Gemini measurements

These historical figures used the previous question format. Verify the [saved receipts](cache.json) with `bun --no-env-file evals/session/experience/hooks/cache.ts --historical`.

The original paired run invoked the installed Codex commands in 30 isolated checkouts against Gemini Decision 2. Each arm ran the same 46 events in ten sessions. The host events were scripted so every arm saw exactly the same evidence. The hooks and provider were live. The [receipts](cache.json) record counts, elapsed times, delivered rule IDs and verdict fingerprints. The order rotated by session. Each event ran in a new hook process.

| Build and cache | Scores reused | Match requests | Match input tokens | All requests | All input tokens | Total hook time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| c340dbb, normal cache | 13 | 47 | 12,794 | 74 | 37,125 | 12.205 s |
| Local questions, match scores cleared | 0 | 58 | 13,871 | 85 | 38,202 | 14.439 s |
| Local questions, normal cache | 28 | 32 | 7,854 | 59 | 32,185 | 11.390 s |

The middle arm cleared only the session's match scores between events. Facts, delivery history, verification and compatibility stayed in place. Comparing the last two rows isolates score reuse. The cache saved **26 provider requests and 6,017 input tokens**, 43.4% of match tokens and 15.8% of total input. The dashboard traced every saved request to its original batch and agreed with the paired difference. Provider cache hits were zero. Compared with the original build using its normal cache, the revised build saved **15 requests and 4,940 input tokens**. Disclosures, applicability and verdicts agreed on all 46 events. Timing includes process startup and provider variance. It excludes setup, cache clearing and agent work.

Eight cases repeated the same diagnosis or control request on a new turn after Stop. Six also included a tool request and result. Here the original and cleared arms both asked 30 match questions. Removing the ancestor and guidance suffix reduced their input from 8,862 to 8,092 tokens. Retaining the last contextual prompt through the intervening events cut that to 15 requests and 4,046 tokens. The ninth case changed from diagnosis to a field lookup. It reused zero scores and withheld diagnosis guidance.

The tenth session used the [guide example](../../../../docs/contextual-matching.md). A second “Yes.” to a differently worded implementation question reused six scores. The question itself was checked again. “Yes.” to a revision question reused three scores, evaluated the different child batch and selected revision. An unrelated question received no instruction. The IDs and neighboring questions differ across these two agreement paths. Identical condition text alone cannot share a score across those batches.

In an earlier separate control, both question paths led to one shared `agree` node. We held the child ID, criteria, peers and evidence (“Yes.”) constant. The two fresh requests had the same provider digest, and Gemini Decision 2 scored both 0.963905. Switching the parent in either direction reused the child score. An unrelated question left the child closed even with the score available. The hook had to establish each new parent first. An earlier “revise the proposal” question scored 0.421 against the parent about revising a guide, so the child stayed unavailable. We made the guide explicit for the controlled comparison.

This workload deliberately favors repeats. On a separate [62-event replay](../../../../docs/contextual-matching.md#migration-results) only three scores were reused. Neither study estimates a typical user's hit rate.

## Interpretation and reproduction

The [runner](native.ts) installs the local package in new Git checkouts, checks the six Codex handlers, enables traces and forwards decision questions through the project's model client. The scoring path uses a live provider. Agent prompts contain only the task and common read-only constraints. The compact question is now standard. Fresh runs of the isolated comparison reconstruct the older suffix in the prompt-only control. Normal Codex sessions exposed tool outcomes that an unscored ephemeral smoke run lacked. The normal client can retain its usual session records. These tests do not measure long conversations, cross-session cache reuse, automatic rule promotion or the effect of blocking a proposed action.

In the original 52 sessions, all 112 client command outcomes agreed with the paired hook request and result records. Four controls had incomplete Stop traces, the Markdown read and the three source reads. Their prompt decisions are available. Two revised diagnosis runs had additional startup text outside session guidance. Across 52 runs the client reported 1,926,406 input tokens including 1,656,608 cached, and 5,476 output tokens. The forwarder handled 386 decision batches. Totals exclude the two author calls and smoke runs. Client times include hook latency and exclude installation. Some runs overlapped. Account charges are unknown.

From the repository root, the [offline report](report.ts) checks saved inputs, experimental instructions, hook events, receipt pairs and outcomes. It runs the fixed local fixtures with literal arguments. It needs no model access.

```sh
bun --no-env-file evals/session/experience/hooks/report.ts
```

For a **fresh paid run**, use a signed-in Codex CLI and a configured Gemini Decision 2 environment with `LINT_ANYTHING_MODEL`, `LINT_ANYTHING_ENDPOINT` and `LINT_ANYTHING_API_KEY`. The runner checks the model and endpoint. Keep these synthetic fixtures isolated. Inspect each proposed rule set before assigning `plans_digest` and `variants_digest` from the respective inspection commands. The original 52 runs used the starter texts at c340dbb. A new run uses the current package.

```sh
bun --no-env-file run build
bun --no-env-file pm pack --quiet
study=evals/session/experience/hooks
out=$(mktemp -d)
bun "$study/run.ts" live "$out/installed.json"
bun --no-env-file "$study/author.ts" live "$out"
bun --no-env-file "$study/author.ts" revision "$out"
bun --no-env-file "$study/diagnosis.ts" inspect "$out"
bun "$study/diagnosis.ts" live "$out" "$plans_digest"
bun "$study/run.ts" marker "$out/marker.json"
bun --no-env-file "$study/isolated.ts" inspect "$out"
bun "$study/isolated.ts" live "$out" "$variants_digest"
bun "$study/isolated.ts" compact "$out" "$variants_digest"
bun --no-env-file "$study/report.ts" "$out"
```
