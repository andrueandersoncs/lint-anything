# Production readiness · December 21, 2026

**Hold broad release claims.** The [desktop study](../evals/session/release/README.md) exercises automatic repair of a specific class of disputed findings. The [local suite](../evals/session/regression/README.md) also preserves failed experiments. Reproducing a failure never counts as resolving it.

## Pending verification and implementation

Read [what users can rely on today](feature-status.md) alongside this engineering checklist. The rows below track open questions about existing behavior, incomplete migrations and the evidence behind public claims. The three holds express the scope of this release assessment. They do not require every host to report every event. When the host exposes no outcome, verify that dependent decisions stay inconclusive and document the limitation.

Each row gives the evidence needed to close it. **Hold** affects qualification of this package across all supported clients. **Open** limits the named claim. These are separate from publishing authorization. Run `bun --no-env-file evals/session/release/readiness.ts` locally for the open list and a nonzero status while holds remain.

| Status | Work | What would close it |
| --- | --- | --- |
| Hold | Desktop and terminal coverage | Repeat the [six-surface installation matrix](../evals/session/hosts.md) on this build, including unrelated hooks, interruption, upgrade, removal, human-submitted Codex Desktop prompts and visible final replies. Check pending disputes across the change to the shared project condition. Old fingerprints can require a new finding. |
| Hold | Missing host evidence | Reconcile missing or delayed completions, pre-execution host rejection, ephemeral transcripts, opaque planning tools and absent final text against authoritative receipts. Verify the [limits](../WORK.md) on each host. Keep an unobservable outcome unknown. Check unexpected helper exits and lost delivery after a successful review. |
| Hold | Current release evidence | Refresh the [A–F comparisons](../evals/session/README.md#results-by-acceptance-criterion) with current coding models, actual received context, matched controls and independent labels. Include real interventions, routine work and losses. Reconcile current public copy and the host matrix before claiming support. |
| Open | General refinement reliability | Repeat [disputes](../evals/session/disputes/README.md) on naturally occurring findings, mixed genuine and false reports, scoped selectors, prior saved suites, independent negatives, stale versions, permission denial, interrupted and resumed reviews on each host. The current automatic file path requires reproducible text, a location and permission. Media, unverifiable items and standalone CLI runs have no equivalent automatic repair claim. |
| Open | Full self-hosting | Resolve [all 312 passages](../evals/session/conversion/README.md), including 196 candidates, 54 needing review and 62 skips. Audit compound procedures, references, genuine fixes and reruns, preserving allowed code, replay, authoring, optimization, rollback, consent, project conventions and operational syntax. Compare unseen multi-turn tasks with and without both static sources on each host. |
| Open | Timely disclosure | [The recursive candidate](../evals/session/authoring-tree/progressive/next/README.md) reached 11/12 timed disclosures, 7/8 transfers and 7/10 on its second independent set. Test withdrawals, later workflow changes, invocation identifiers, conflicts and competing instructions under the guidance budget. Preserve silence on irrelevant tasks. |
| Open | Live discovery and self-refinement | [Project settings](../evals/session/discovery/README.md) missed 5 of 654 eligible practices and produced one unwanted practice and one unwanted file invitation. Separate coverage checks, endorsements, withdrawal and ambiguous file feedback. Recheck package defaults independently, including timeout and incomplete usage cases. Verify both refinement directions on fresh examples. |
| Open | Candidate promotion and transfer | In this checkout the independent review and rule ownership proposals await independent support. Verify before activation. Measure durable learning, task changes, exceptions, regressions and cross-client transfer from fresh repository memory. Repeat [historical learning](../evals/session/history-project.md) on authorized chronological holdouts. |
| Open | Automatic rule optimization | Verify multi-rule consolidation, ancestry edits, scoped reuse, conflicting instructions and rollback against independent examples before deployment. A replayed proposal alone authorizes no rule change. Measure relevance and violation detection separately and together. |
| Open | General performance and impact | Replicate [cache savings](../evals/session/regression/README.md#cache-effectiveness) across projects, models, deadlines and graph shapes with paired quality labels, input usage and unavailable requests. Reconcile dashboard correction attribution with real linked outcomes. Provider billing, coding-agent spend and causal benefit remain separate measurements. |

## Legacy cleanup

All six items still exist. The first two are candidates for migration. The next three serve compatibility, and the last preserves a public API. Each has a different retirement condition. This inventory does not authorize removal.

| Status | Work | Retirement condition |
| --- | --- | --- |
| Legacy | [AGENTS.md](../AGENTS.md), [SKILL.md](../skills/lint-anything/SKILL.md), skill references and setup links | Remove validated instructional duplication after equivalent delivery is demonstrated. Update setup, learning prompts, the dashboard clipboard prompt and site together. Keep executable helpers and permission checks. The current package ships a subset of this repository's rules. |
| Legacy | Operational teaching in [dispute handoff](../learning/dispute.ts) and [learning prompts](../learning/prompt.ts) | Move transferable instruction text to verified branches with demonstrated timely delivery. Keep evidence binding, allowed actions and activation checks in the runtime. |
| Legacy | [Old hook command](../timeline/hook-settings.ts) recognition in [setup](../setup.js) | Keep the upgrade matcher until supported installations migrate. Removing it now can duplicate hooks. The command builder still serves current clients. |
| Legacy | [Historical export and split import](../session/history.ts) handling, [source binding](../session/learning.ts) and [older review inputs](../session/review-session.ts) | Migrate older sources and pending records with replay of duplicate, provenance, expiry and contradictory feedback cases before retiring readers. |
| Legacy | [Prompt-dependent compatibility](../session/compatibility.ts) for older recordings and unwrapped callers | Version recordings and migrate remaining callers before removing this fallback. Preserve compatibility checks for newly edited rule sets. |
| Legacy | Deprecated [Clef and ClefError exports](../src/lib.ts) | Migrate public consumers to DecisionModel and DecisionModelError before a breaking release. The Workers AI provider remains supported. |

Keep archived skill controls, rejected experiments and earlier decisions reproducible. A cold traversal uses the same matcher with no reusable scores. The manual CLI, provider adapters, diagnostic replay and refusal to infer missing outcomes are intentional boundaries.

## Design cross-check

The [decision record](design.md) and [original conversation](design-session.md) govern direction. The 27 proposed checks below index the [historical evidence](../evals/session/independent-acceptance.md) and [later revisions](../evals/session/vision.md). They do not constitute a new sign-off on every client.

| Proposed checks | Current implementation and limit |
| --- | --- |
| AC 0.1, AC 0.2, AC 0.3 | [CLI and prefix comparisons](../evals/session/README.md) preserve the interface and isolate fixtures. Static baselines predate this package. |
| AC 1.1, AC 1.2, AC 1.4 | [Host collection](../evals/session/regression/collection.ts) correlates ordered events. [Selector checks](../evals/session/graph-leaves.ts) distinguish linked unknown outcomes from pending operations. Desktop gaps remain visible. |
| AC 1.3, AC 5.2 | [Current evidence boundaries](../evals/session/authoring-tree/recursive/novelty.md#evidence-boundaries) supersede older screening claims. Visible text can contain secrets or URLs. Recheck consent, isolation, cleanup and retention under that policy. The original excluded-marker claim no longer holds for supplied visible text. |
| AC 2.1, AC 2.2, AC 2.3, AC 2.4 | [Enforcement](../session/engine.ts) evaluates observable matches, ordered conditions and verdicts. The host and agent control execution. The [repair study](../evals/session/release/README.md) checks one continuation, no second block and zero false correction credit. |
| AC 3.1, AC 3.2, AC 3.3 | [Discovery](../evals/session/discovery/README.md), [promotion](../evals/session/learning.ts) and [transfer](../evals/session/transfer-native.md) separate a suggestion from verified activation. Host-specific examples and missed lessons constrain generalization. |
| AC 3.4, AC 3.5 | [Earlier optimization](../evals/session/decision-report.md) caught 1/8 breaches end to end. [Earlier teaching](../evals/session/memory-fresh.md) activated 1/4 lessons. Neither study supports a general superiority claim. |
| AC 4.1, AC 4.2, AC 4.3, AC 4.4 | [Graph](../session/rules.ts) and [matcher](../session/engine.ts) allow simultaneous paths and shared descendants. [Maintenance](../evals/session/maintenance.ts) checks restructuring. [Measured reuse](../evals/session/branch-report.md) depends on the workload. |
| AC 5.1, AC 5.3 | [Historical imports](../session/history.ts) require opt-in and provenance. Keep time-split results separate from live impact. |
| AC 6.1, AC 6.2 | [Traces and replay](../evals/session/trace-intents.md) distinguish disclosures, verified fixes and unresolved evidence. Replay cannot establish how a real coding agent would have reacted to different guidance. |
| AC 6.3, AC 6.4 | [Prior client matrix](../evals/session/hosts.md) and [coding trials](../evals/session/coding-scoped.md) cover earlier revisions. The 14/16 versus 15/16 trial had zero blocks. [Actual corrections](../evals/session/correction.md) were tested separately. |
