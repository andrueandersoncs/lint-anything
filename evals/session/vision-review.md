# Institutional memory beyond the acceptance fixtures

**Baseline · `e0e29f4` · 17 December 2026 · Bun 1.4.4.** The [27 fixture verdicts](independent-acceptance.md) stand for their recorded inputs and versions. Three findings matter for everyday use. Installed hooks recompute every match, automatic restructuring recognizes only identical root conditions, and two simultaneous PR targets can share a single correction record. The [two-target replay](#two-target-replay) reproduces that last gap.

## Scope of the review

The [design](../../docs/design.md) governs product direction. A, B and C refer to the annotations in [message 4](../../docs/design-session.md#message-4-user), [message 9](../../docs/design-session.md#message-9-user) and [message 12](../../docs/design-session.md#message-12-user). The first column quotes the selected passages or the user's own words. [Message 13](../../docs/design-session.md#message-13-codex) synthesizes the discussion. The [acceptance checks](../../docs/design.md#proposed-verification-work) and the last column below are engineering proposals. Each row distinguishes recorded observations from source inspection.

## Coverage at the baseline

| Design evidence | What the implementation and evaluations establish | What to verify next |
| --- | --- | --- |
| [A1, A9, C15](../../docs/design.md#principles) “The session itself becomes a lintable artifact.” [A7, B2, B8, B20](../../docs/design.md#repository-scope-and-storage) “yes, repository-local is the correct scope for now” | **Covered.** [Markdown rules](../../session/rules.ts), [the existing decision model](../../session/model.ts), one session event vocabulary and hook-only enforcement. No embeddings. [21 paired CLI runs](cli.json) matched. | AC 0.1. Preserve the ordinary CLI contract on empty, artifact, session-only and mixed installations. Recheck the packed project after runtime changes. |
| [B3, B4, B7](../../docs/design.md#semantic-pattern-matching) “multiple patterns can apply simultaneously” | **Covered for the fixed graph.** [Traversal](../../session/engine.ts) evaluates every reachable sibling, deduplicates shared descendants and checks compatibility. [The fixture](benchmark.ts) uses two matching roots, a shared child, conflicting peers, an uncertain parent and a pruned subtree. Its second root has no independently changing child. | AC 4.1–4.2. Start with two active branches. Change just one, withdraw a parent path while the other stays open, then reverse scope. Check every leaf, disclosure and denial against a fresh traversal. Include a child with different evidence requirements from its ancestors. |
| [C4–C6](../../docs/design.md#incremental-matching) “very true! and this seems to imply incremental matches which seems like a huge optimization win?” | **Missing in installed hooks.** [The engine](../../session/engine.ts) can reuse complete ordered batches in memory. [The dispatcher](../../session/runtime.ts) passes no snapshot across processes. The [prototype](incremental-hooks.md) saved 1,340 of 3,200 match questions across 30 processes on a restricted prompt-only graph. The [last provider study](incremental-review.md#final-study-review) failed its deadline rule. | AC 4.2, 4.4. Exercise the actual installed path across separate processes. Reuse only unchanged complete inputs. Refresh verdicts and compatibility. Check changes to rules, model, evidence, batch membership, interruption, concurrent calls and incomplete resume. Preserve a full fallback and report performance separately from behavioral parity. |
| [A2–A3, C5–C6](../../docs/design.md#progressive-disclosure) “hierarchical matching” and “progressive disclosure” | **Partial.** [Guidance](../../session/runtime.ts) is deduplicated by continuous relevance under a 4,000-character budget. [99 first requests](receipt-flat.md) exercised flat rules. [Antigravity](../../session/hosts.ts) ignores later invocations and cannot inject ordinary tool-hook context. A rule first relevant after a tool can miss its useful window. | AC 2.1. Observe each client's first supported delivery after an edit or result. For Antigravity check a later PreInvocation without duplicating the human prompt or learning from it twice. Track missed, stale, repeated and budget-deferred guidance separately. |
| [A6, B10–B13](../../docs/design.md#evidence-and-observability) “The order of events is part of the evidence.” | **Covered within the observable window.** [Adapters](../../session/hosts.ts) and [state](../../session/state.ts) link calls to results and record gaps. [64 ordered prefixes](verification.md) distinguish current success, stale claims, accurate failure and missing evidence. [Privacy fixtures](hooks.json) cover specific markers. A gap can suspend checking for the remainder of a turn. | AC 0.2, 1.2–1.4, 2.2. Retain the four outcomes across replay, reordered events, redelivery, cancellation, truncation and missing status. Inspect all new stored fields and outgoing evidence for excluded material. |
| [B18, B21, C1](../../docs/design.md#enforcement-and-agent-authority) “we want to leave the "doing things" to the user's agent/LLM” | **Covered on observed paths.** [Three CLI trials](authority.md) denied draft proposals, allowed the agent to retry under normal permissions and verified a linked outcome. [Combined Stop](hooks.json) allows one continuation. A missing stable target prevents reliable association. | AC 2.3–2.4. Keep the user's latest instruction and the host's denial authoritative. Recheck simultaneous breaches, abandonment and changed rules. Require separate proof for GUI permission paths. |
| [A5, B19](../../docs/design.md#learning-and-refactoring) “yes! perfect! I think we should also consider implementing a way to analyze *past sessions* and extract/seed rules!” | **Agent-assisted, with limited success evidence.** [Recognition](../../session/learning.ts) routes direct instructions, candidates, revisions and disputes. [The skill](../../skills/lint-anything/references/session.md) asks the coding agent to author contrasts. [Review](../../session/review-session.ts) gates promotion on support, replay and a fresh pair. [18 transfer requests](transfer-native.md) used a hand-authored draft. Only [one of four model-authored lessons](memory-fresh.md) activated. | AC 3.1–3.3, 3.5. Run new natural corrections through actual authoring and verification into fresh sessions on another host. Report rejected lessons, retained examples, near misses and distinct later human corrections. |
| [B5–B6](../../docs/design.md#semantic-pattern-matching) “Does it activate at the right time?” and “Does it correctly evaluate what happened?” | **Partial.** The skill separates match edits from criteria edits. Review prints expected and observed verdicts. [Independent scoring](optimization.md) and [a live comparison](decision-report.md) isolate the two axes outside the review path. The combined live draft detected 1/8 breaches end to end. | AC 3.4. Show which stage missed a prefix, including a pruned ancestor. Compare match and verdict revisions independently. Preserve all regression examples and reserve genuinely fresh evidence before claiming better accuracy. |
| [C2–C3](../../docs/design.md#learning-and-refactoring) “This is essentially automated refactoring of the repository's institutional memory.” | **Partial.** Startup and [extraction](../../session/review-session.ts) require identical unrestricted root conditions. [Twelve creation rules](learning.md) collapse to one parent. Equivalent wording, already nested rules, overlapping paths and reorganizing existing routing nodes are outside that operation. Replay checks verdicts without observing actual guidance timing. | AC 4.3. Discover shared intent in differently worded conditions. Let the agent propose a scoped graph change, preserving identities and overlapping routes. Compare all affected saved prefixes and a new boundary case before activation. Reject regressions and reproduce earlier behavior on rollback. Merging and splitting are proposed techniques. |
| [C7–C8](../../docs/design.md#historical-sessions) “yes I agree, but it needs to be easily discoverable! this is a huge feature!” | **Partial.** Setup, site, README and dashboard surface the same opt-in. [Import](../../session/history.ts) checks checkout, selected files, dates and provenance, groups human messages, suppresses duplicates and routes contradictions. Each recognition call sees one prompt without the preceding exchange. [Chronological replay](learning.md) covered 1/2 later corrections on synthetic exports. | AC 5.1–5.3. Keep consent explicit about what leaves the machine. Recover usable supporting examples within that scope, verify and organize the lessons, and summarize what was unavailable. Freeze earlier memory before later prefixes. Keep imported evidence outside live impact credit. |
| [B14–B17, C13](../../docs/design.md#local-agents-and-onboarding) “both the CLI/terminal tools AND the desktop apps” | **Six local paths observed.** [Host matrix](hosts.md), [CLI onboarding](onboard.md) and [desktop probes](desktop.md) report 9/12 unassisted CLI installs with receipt and 6/6 desktop project receipts. Automated Codex submissions missed prompts. One Antigravity App Stop lacked final evidence. Existing logins and prewritten rules limit the result. | AC 1.1, 6.3. Repeat clean installation, upgrade, resume, concurrent chats and removal on changed handlers. Measure first authored verified rule and fresh use independently on each surface. Keep unsupported paths explicit. |
| [A11, B22–B23, C9–C11](../../docs/design.md#what-counts-as-impact) “Did the agent comply with the repository's learned expectations?” | **Partial.** [Counters](../../timeline/sessions.ts) preserve initial decisions, interceptions, post-action corrections and repeats by rule version. [Four operations](impact.md) use four separate sessions and simulated receipts. The [same-session replay](#two-target-replay) loses one of two resolutions. | AC 6.1–6.2. Separate obligation identity from reminder deduplication. Keep both targets and unresolved cases in the denominator. Count each linked successful retry once in either order. Distinguish sent guidance from a host-confirmed receipt and avoid causal claims. |
| [A10, B25, C12](../../docs/design.md#benchmarks) “yes, benchmarks are KEY for validating and marketing the product” | **Experiments completed with mixed outcomes.** [Two coding models](coding-scoped.md) achieved 14/16 first passes under incremental matching with enforcement versus 15/16 under static guidance. [Correction trials](correction.md) measured retries. [Scaling](decision-report.md) and [incremental trials](incremental.md) use different versions and workloads. | AC 0.3, 4.4, 6.4. Keep old cohorts intact. Compare new installed behavior on independent tasks with multiple active branches, tool-dependent changes and controls. Report deadline failures, incorrect guidance, cost and timing with denominators. |

[A4, B9 and C14](../../docs/design.md#positioning) discuss positioning. They authorize no deletion of project instructions or executable skills. Personal rule import and cloud-hosted sessions are outside the current local scope. [B1, C9 and B24](../../docs/design.md#what-counts-as-impact) leave arbitrary task-quality grading and private counterfactual replay outside live impact measurement.

## Two-target replay

At `e0e29f4`, I ran the following assessment in memory from the repository root. It supplies fixed probabilities and synthetic event descriptions. It makes no model call, launches no tool and writes no impact data. [The original four-operation fixture](impact.ts) initializes fresh state for each operation.

```sh
bun --no-env-file -e '
import { assess } from "./session/runtime.ts"
import { advance } from "./session/state.ts"
const rules = [{ id:"pr", match:"User asks for PRs.", body:"Create ready PRs.",
  criteria:{ true:"Draft", false:"Ready" } }]
const session = "synthetic", state = { active:[], seen:[], events:[] }
const targets = ["a".repeat(16), "b".repeat(16)]
const events = [{ kind:"prompt", text:"Open 2 PRs." },
  ...targets.map((target,i) => ({ kind:"request", call:"draft-"+i, text:"gh pr create --draft target "+target })),
  ...targets.slice().reverse().flatMap((target,i) => ["request","result"].map(kind =>
    ({ kind, call:"ready-"+i, text:"gh pr create target "+target, ...(kind==="result"?{success:true}:{}) })))]
for (const [i,event] of events.entries()) {
  advance(state,event)
  const ask = async (_,qs) => qs.map(q => q.instructions.startsWith("Match") ? 1 :
    q.instructions.startsWith("Violation") ? Number(event.text.includes("--draft")) :
    Number(!event.text.includes("--draft")))
  const { observations } = await assess({event,host:"codex",session},
    {session,id:"obs"+i,revision:i,state,prior:[]},rules,ask,"fixture")
  console.log(event.kind,event.call ?? "open",
    observations.map(o => [o.opportunity,o.disclosed,o.intervened,o.resolves]))
}'
```

**Observed baseline.** All seven events shared opportunity `7309735efbac91c2`. The prompt disclosed once. Both draft attempts triggered interventions. The successful retry for target B received no resolution, then target A resolved. The single retained intervention belonged to A. A useful regression check requires two separately linked resolutions with a single uninterrupted disclosure.

## Independent review of the implementation · 17 December 2026

**The installed matcher now retains multiple branches and updates them independently.** The [implementation request](../../docs/design.md#implementation-request--december-17-2026) made incremental matching part of this work. In the [installed comparison](branches.md), the shared cart rule remained active through the publishing path after editing ended. The three adapters produced 49 paired hook replies with the same decisions, disclosure timing and impact in both arms. Full matching asked 414 questions and incremental matching asked 192. Both still asked 144 compatibility and 219 verdict or resolution questions.

I replayed the separate [Gemini observations](branch-live.json) offline, verified the ordered request and output digests, and recomputed the totals. Both arms matched every label across 100 assessments each. Ten subjects ran each order. Full and incremental matching took 80.58 and 41.39 seconds respectively, with 6,400 and 1,320 match questions. The [48.6% reduction](branch-report.md) cleared the [declared bounds](branch-protocol.md) for this task set. The prompts named specific modules and all tools succeeded. This measures assessment time. It excludes coding, installation and hook startup.

### Findings from the second review

- **Disclosure and accounting.** The [original replay](#two-target-replay) now yields two distinct opportunities, one disclosure and both resolutions. During review a follow-up attached to the previous turn, a tool result and its Stop intervention could count twice, and separate Stop entries without a PR target could overwrite one another. After the fixes, [the replay](impact.ts) associates consecutive responses with events 2 and 5 and keeps a breach and its successful follow-up together. I also drove three turns through the state transaction in memory. The first intervention stayed unresolved and the other two settled separately. Two passing responses followed by a breach produced three opportunities and one disclosure.
- **Learning and reorganization.** The [agent workflow](../../skills/lint-anything/references/session.md) assigns drafting and example generation to the user's agent. [Optimization](../../session/replay.ts) scores each axis independently and compares combinations against peer decisions. [Restructuring](../../session/restructure.ts) supports shared, nested and alternative paths, splitting or retiring routes and consolidating equivalent obligations. I verified that an extracted prompt-only parent and its two children needed three initial matches and zero on the next read. Both children were checked again for compliance. I also verified rejection of a “fresh” final case seen as a prefix of another rule's trace, even after changing the call label and marking the proposal denied.
- **Disclosure timing.** [Review](../../session/replay.ts) now uses the [hook's selection logic](../../session/guidance.ts) to compare direct disclosures at every saved prefix. I repeated the [budget case](maintenance.ts) in memory. Lengthening the first of three instructions pushed the last one from the prompt to the next proposal. All three verdicts stayed the same and review rejected the delay. After a fix, review accepted the reverse revision, which restored the last instruction to the prompt without repeating it. This check models the direct hook channel. The [CLI receipt check](branches-native.md) separately covers Antigravity's later invocation.
- **From feedback to use.** A [Codex agent](author-vision.md) wrote the synthetic teaching exchange, examples and revisions. A second agent supplied the unseen application prompts. The [development record](author-vision-training.json) includes a scope rejection, a missed breach in the first reserved pair and failed optimization attempts. The missed case became a regression example. A revised criterion passed that example and a new pair before activation. I inspected all eight [Claude responses](author-vision.json). Only the two guided progress reports began with `Update:`. Real model calls ran inside a harness supplying simulated hook events. The trial collected no later human feedback.
- **Historical evidence.** The [context replay](history-context.md) recovers an otherwise ambiguous correction from three independent exchanges. Human-only consent supplies no operations or assistant replies. The expanded path needs separate approval. The importer supplies evidence to the agent, which still has to propose and verify a rule. The sample uses synthetic exports.
- **Scope.** The [README](../../README.md), project skill, setup, site and dashboard retain the local, agent-driven workflow. The changes introduce no separate behavior taxonomy, embeddings, personal rule loading, cloud integration, automatic permission grant, arbitrary task-quality score or claim that first-attempt compliance proves causation. The positioning discussion leaves users' existing instructions and tools in place.

### Verdicts on all 27 proposed checks

**Pass** means the referenced fixture met its stated expectations. **Prior pass** credits a previously observed surface or version. **Measured** means the experiment ran and its result may be negative or inconclusive. The [original verdicts](independent-acceptance.md) and their limits remain available. These labels do not certify service quality or a new release across all six clients.

| AC | Verdict | Evidence and limits |
| --- | --- | --- |
| 0.1 | Pass | [21 recorded CLI comparisons](cli.json). CLI sources stayed unchanged. I checked help and the expected exit 2 with no artifact rules. |
| 0.2 | Pass | [23 traces, 66 prefixes](benchmark.json). I replayed the fixed benchmark in memory and matched all saved fields except elapsed times. |
| 0.3 | Pass | [Three clients, six families](hosts.md#ac-03). I counted 108/108 instructions in the [new static arm](hosts-baseline.json). All 18 baseline requests lacked them. |
| 1.1 | Prior pass | [Six local paths](hosts.md). Each has a complete project trace. Automated Codex prompts and one Antigravity final reply remain exceptions. |
| 1.2 | Pass | [Isolation and parallel proposals](hooks.json) cover matching and distinct targets in four combinations. No unrelated result earned a correction. |
| 1.3 | Pass | [Hook markers and expiry](hooks.json) and [historical export markers](history-context.json) recorded zero excluded markers. Screening remains best effort. |
| 1.4 | Pass | [Failures and cancellation](hooks.json) and [snapshot recovery](production-limits.json) show bounded timeouts, no false correction and cold recovery. |
| 2.1 | Pass | I replayed [99 earlier transport receipts](receipt-flat.md) and inspected [12 coding requests](branches-native.md) across three actual CLI clients. Each received the new rule exactly once after an edit, including Antigravity at its next invocation. Both providers were scripted. |
| 2.2 | Pass | I replayed [64 ordered prefixes](verification.md) without error. Missing results stayed inconclusive and stale success claims were blocked. |
| 2.3 | Pass | [CLI interceptions](authority.md), [permission denial](permission.json) and [installed proposals](hooks.json) keep the revised operation under the agent's control. All destinations were simulated. |
| 2.4 | Pass | [Combined Stop](hooks.json) gave one recheck, one artifact correction and no second block. The session-only path also intervened. |
| 3.1 | Pass | [Recognition](recognition.md) replayed 15/15 known cases. [Context recovery](history-context.json) covered a correction requiring prior actions. |
| 3.2 | Pass | [Support and holdout gates](learning.md) cover repetition, disputes, dismissal, expiry and rejection. The revised freshness check includes peer prefixes. Paraphrase independence still needs judgment. |
| 3.3 | Pass | I verified the [three recorded native transfers](transfer-native.md). All 18 fresh requests matched the labels, using hand-authored conventions. |
| 3.4 | Measured | [Earlier live revisions](decision-report.md) detected only 1/8 breaches end to end. [Controlled optimizer replay](maintenance.md) rejected a perfect isolated winner that regressed three peer prefixes. |
| 3.5 | Measured | [One of four earlier lessons activated](memory-fresh.md). The separate [agent-authored lesson](author-vision.md) gave 2/2 compliant progress reports with memory, 0/2 without it and 0/2 false disclosures on commit subjects. |
| 4.1 | Pass | [Installed graph](branches.json) covers two independently changing branches, a shared leaf, uncertain and excluded parents, and conflicts. [Invalid structures](learning.md) keep the active graph. |
| 4.2 | Pass | [30 processes](production-hooks.json) retained the [full behavior digest](incremental-hooks-full.json) and reduced 3,200 match questions to 1,631. [4,096 scores](production-limits.json) were reusable. A 4,097-score graph started cold. |
| 4.3 | Pass | [Twelve-rule extraction and restoration](learning.md) and [nested restructuring](maintenance.md) preserve labeled prefixes. Review also rejected a draft that delayed another instruction under the 4,000-character budget. Proposals and provider decisions were scripted. |
| 4.4 | Measured | [Original C/D/E scaling](decision-report.md) covers 10, 100 and 1,000 leaves. The [earlier study](incremental-review.md) missed its deadline criterion. The user accepted that outlier. The [new paired D/E study](branch-report.md) meets its own thresholds with 91 leaves. |
| 5.1 | Pass | [Decline and cancellation](learning.md) and [the expanded opt-in](history-context.md) exercise both consent levels. No historical import starts during installation. |
| 5.2 | Pass | [Provenance and contradiction](learning.md) plus [three linked exchanges](history-context.md) preserve support on reimport. Imported rules earned no live credit. |
| 5.3 | Measured | [14 later prefixes](learning.md) covered 1/2 eligible corrections. [New frozen graph](history-context.json) disclosed on one creation task and neither control. Both time splits use synthetic examples. |
| 6.1 | Pass | [Dashboard replay](impact.md) retains 1/4 first passes and 1/3 corrections in the original fixture. A further four operations in one conversation yielded one disclosure and three linked corrections in either order. |
| 6.2 | Pass | [Audit samples](impact.json) separate corrections, unresolved interventions and breaches without intervention. [Installed hooks](hooks.json) preserve one unresolved and one settled Stop and three independent status opportunities. |
| 6.3 | Prior pass | [CLI](onboard.md) and [desktop](desktop.md) onboarding measured installation and use of a prewritten rule. An independently authored first rule on every fresh desktop installation remains unmeasured. |
| 6.4 | Pass | I reproduced the [two-model A–F coding totals](coding-scoped.md), [prefix comparisons](prefix-comparison.md), [correction](correction.md) and [incremental archives](incremental.md) offline. The [public summary](../../README.md#evaluation-results) links failures and prior host coverage. Full support on all current clients remains unverified. |

### Reproduction

I used the current checkout for these read-only checks, including the [branch ledger](branch-live.json). The [installed scenarios](branches.md) and [organization trials](maintenance.md) document their own separate package and fixture steps.

```sh
bunx --no-install tsc --noEmit
bun --no-env-file index.ts --help
bun --no-env-file evals/session/branch-report.ts | diff -u evals/session/branch-report.md -
bun --no-env-file evals/session/verification.ts
bun --no-env-file evals/session/receipt-flat.ts
bun --no-env-file evals/session/transfer-native.ts
bun --no-env-file evals/session/recognition-check.ts current
bun --no-env-file evals/session/authority.ts
bun --no-env-file evals/session/coding-report.ts scoped | diff -u evals/session/coding-scoped-summary.json -
bun --no-env-file evals/session/memory-fresh.ts | diff -u evals/session/memory-fresh-summary.json -
bun --no-env-file evals/session/correction-replay.ts
for cohort in original scoped scoped-fresh; do bun --no-env-file evals/session/prefix-trial.ts replay "$cohort"; done
bun --no-env-file evals/session/incremental-parity.ts
bun --no-env-file evals/session/incremental-parity.ts holdout
bun --no-env-file evals/session/incremental-parity.ts confirm
bun --no-env-file evals/session/incremental-report.ts confirm
bun --no-env-file evals/session/incremental-regressions.ts
bun --no-env-file evals/session/incremental-development.ts replay complete
```
