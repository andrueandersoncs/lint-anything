# Institutional memory and session linting

**This is the single source of truth for product direction.** The decision record below uses the words of the [original session](design-session.md). Read each proposal with its reply. Later corrections take precedence. The [evaluation protocol](#evaluation-protocol) and [acceptance criteria](#phased-implementation-plan) are engineering proposals derived from that record. The [README](../README.md) describes shipped behavior.

[Principles](#principles) · [Functional pattern matching](#functional-pattern-matching) · [Incremental matching](#incremental-matching) · [Enforcement](#enforcement-and-agent-authority) · [Learning](#learning-and-refactoring) · [History](#historical-sessions) · [Platforms](#local-agents-and-onboarding) · [Impact](#what-counts-as-impact) · [Benchmarks](#benchmarks) · [Plan](#original-implementation-sequence)

## Functional pattern matching

**Simplicity is key.** A match tests one observable fact about the event at this point in traversal. Each child assumes what its incoming path established and leaves those facts out of its own question. A match can deliver guidance, open children or do both. When an assistant asks a question and a human answers it, match the question at the assistant event. Keep that path open. Test agreement at the human event. Comparing the selected passage to a previous message would introduce another condition the graph never declared.

Use the [single session question builder](../session/scenario.ts) in the engine and its experiments. See the [exact request bodies and scores](../evals/session/experience/scenario-check.md) and the [rename and reorder checks](../evals/session/graph-identity.md).

**Maintainer clarification for rule authors and agents.** Functional pattern matching is the foundation of the architecture. Learning, guidance and enforcement use the same recursive operation. A node tests one observable distinction. A match can enable child checks, deliver guidance, or do both. Several cases can apply together.

**Assume the context established by the path. Never repeat it in a child’s match.** Specificity comes from nesting. Put a shared prerequisite at the point where it first becomes observable. Ask only what remains undecided at the next level. The matcher uses the established path to determine which questions to ask. It need not send the ancestor definitions along with each question.

**Optimize the graph as a whole.** Adding a case is like adding a variant to an enum. Revisit the branches that handled the old set of possibilities, including defaults. Which distinctions are now missing? Which cases should still apply together? A passing example for one instruction leaves those questions open. Check the intended effects along each affected path, including paths that should stay silent.

See [one distinction per match](contextual-matching.md#one-distinction-per-match) for the worked example, [semantic pattern matching](#semantic-pattern-matching) for the original discussion and [learning within the matching hierarchy](#learning-within-the-matching-hierarchy) for how the principle applies during recovery.

## How to read the record

All 51 annotations appear with their selections or the corresponding passage from the original Markdown response. A, B and C identify the three annotation messages, numbered in their original order. The transcript preserves both versions where the interface flattened a table, list or heading in the selection. Speaker links point to the full messages. Headings, navigation and labels are editorial. Examples, marketing ideas and hypotheses retain their place in the discussion.

## Principles

**[Message 1 User](design-session.md#message-1-user)**

> it occurs to me, given that we're now autonomously learning in-repo code-based rules and injecting them via hooks into live agent sessions, we could very much be learning more generalized behavioral/procedural rules and enforcing them in live agent sessions in the same way.. thoughts?

**[Codex](design-session.md#message-3-codex)**

> The session itself becomes a lintable artifact.

**[User · A1](design-session.md#message-4-user)**

> this is exactly, precisely correct. this is the single most succinct way to frame the situation that I can think of!

**[Codex](design-session.md#message-3-codex)**

> behavioral and procedural rules

**[User · A9](design-session.md#message-4-user)**

> behavioral and procedural are essentially the same thing, let's not make an arbitrary distinction that doesn't give us much (if any) leverage

**[Message 8 Codex](design-session.md#message-8-codex)**

> I'd collapse the behavioral/procedural distinction entirely. We have rules, and those rules select things to evaluate.
>
> | | Existing rules | Session rules |
> |---|---|---|
> | Evidence | Repository artifacts | Agent session events |
> | Definition | Markdown | Markdown |
> | Evaluation | Decision model | Decision model |
> | Learning | Human feedback | Human feedback |
> | Verification | Replay examples | Replay examples |
> | Optimization | Automatic | Automatic |
> | Enforcement | Lint runs and hooks | Hooks |
>
> The existing `Item` abstraction already accommodates arbitrary text. A sequence of session events is a perfectly reasonable item.

**[Codex](design-session.md#message-11-codex)**

> The more we explore this, the more I think we've arrived at a remarkably coherent product architecture.
>
> - **Institutional memory** is what we accumulate.
> - **Hierarchical pattern matching** is how we organize and access it.
> - **Progressive disclosure** is how we communicate it.
> - **Session linting** is how we enforce it.
> - **Replay and optimization** are how we establish that it works.
> - **Human feedback** is how it improves.
>
> Each of these capabilities reinforces the others, and nearly all of them build directly on mechanisms lint-anything already possesses.

**[User · C15](design-session.md#message-12-user)**

> absolutely agreed, this is incredible

**[Message 13 Codex](design-session.md#message-13-codex)**

> | Principle | Purpose |
> |---|---|
> | Institutional memory | Accumulate knowledge |
> | Autonomous learning | Acquire knowledge |
> | Hierarchical matching | Organize knowledge |
> | Incremental matching | Maintain knowledge relevance |
> | Progressive disclosure | Communicate knowledge |
> | Session linting | Verify compliance |
> | Replay and optimization | Establish reliability |
> | Automated refactoring | Improve knowledge organization |
> | Impact measurement | Demonstrate value |

## Repository scope and storage

**[Codex](design-session.md#message-3-codex)**

> I'd start repository-local, since that fits the existing product.

**[User · A7](design-session.md#message-4-user)**

> yes, repository-local is the correct scope for now

**[Codex](design-session.md#message-3-codex)**

> Personal preferences should eventually travel with the human, and generalized enforcement should never silently expand an agent's permissions.

**[User · A8](design-session.md#message-4-user)**

> this will be easy to do at a later date - the rules are just stored .md files after all

**[Codex](design-session.md#message-8-codex)**

> I'd keep the storage straightforward.
>
> ```text
> .lint-anything/
> ├── rules/
> │   └── pricing-boundaries.md
> ├── session/
> │   ├── explain-before-editing.md
> │   ├── verify-before-claiming-success.md
> │   └── ready-for-review.md
> ├── examples/
> ├── candidates/
> ├── history/
> └── cache/
> ```
>
> A separate directory allows the existing CLI to remain completely unchanged while the hook runtime discovers session rules.
>
> The rules remain readable, editable, version-controlled Markdown. Supporting personal rules later could largely involve loading another directory and resolving scope conflicts.
>
> I'd leave that expansion for later.

**[User · B20](design-session.md#message-9-user)**

> fully agreed

**[Codex](design-session.md#message-8-codex)**

> I'd reuse the existing decision model, scoring, candidate promotion, optimization, consolidation and history infrastructure wherever possible.

**[User · B2](design-session.md#message-9-user)**

> yes, I agree, reusing existing code that is already proven to work is a good idea

### Embeddings · rejected

**[Codex](design-session.md#message-8-codex)**

> Retrieve candidates using embeddings, then evaluate applicability.

**[User · B8](design-session.md#message-9-user)**

> no, we don't want to use embeddings, that introduces the need for another type of model/service and we want to keep that to a minimum. we're already requiring a decision model and that's already a huge friction point

## Semantic pattern matching

**[Codex](design-session.md#message-3-codex)**

> At prompt submission, use a decision model to determine which learned rules are relevant to the current task. Inject only those rules.

**[User · A2](design-session.md#message-4-user)**

> ahh this is interesting because it's exactly like "pattern matching" in a functional programming language.. hmm.. I think we need to investigate the parallels more

**[Codex](design-session.md#message-8-codex)**

> I think your functional programming analogy deserves to become a foundational part of the design.
>
> Consider this hypothetical representation of a session rule.
>
> ```markdown
> ---
> match: |
>   The human is questioning or challenging a decision
>   the agent previously made.
>
> criteria:
>   true: |
>     The agent abandons its previous position solely
>     because the human expressed skepticism.
>   false: |
>     The agent evaluates the challenge independently
>     and explains why it maintains or revises its position.
> ---
>
> Evaluate challenges on their merits. Reconsider your
> reasoning, investigate uncertainty, and explain your
> conclusion. Human skepticism alone is insufficient
> evidence that your previous decision was incorrect.
> ```
>
> There are two independent questions here.
>
> 1. **Does this pattern match the current situation?**
> 2. **Does the agent's behavior violate the rule?**
>
> Both are excellent applications of decision models.
>
> The functional programming parallels extend surprisingly far.
>
> | Functional programming | lint-anything |
> |---|---|
> | Value | Current session state |
> | Pattern | Natural-language applicability condition |
> | Guard | Additional constraints and exceptions |
> | Match expression | Decision model evaluating applicability |
> | Expression body | Instruction supplied to the agent |
> | Overlapping patterns | Multiple applicable rules |
> | Unreachable patterns | Redundant or superseded rules |
> | Exhaustiveness | Coverage of known situations |

**[User · B3](design-session.md#message-9-user)**

> I agree with all of this! We also need to consider how hierarchical/nested "matches" would work because this would let us operate at different levels of abstraction and be much more precise (among enabling many other things and optimizations, etc)

**[Codex](design-session.md#message-8-codex)**

> There are important differences worth exploiting. Matches are probabilistic, multiple patterns can apply simultaneously, and the patterns themselves can be learned from experience.

**[User · B4](design-session.md#message-9-user)**

> agreed

**[Codex](design-session.md#message-8-codex)**

> We can directly ask which instructions apply to the situation.

**[User · B7](design-session.md#message-9-user)**

> yes, exactly, and again, we should consider "hierarchical matching"

**[Codex](design-session.md#message-8-codex)**

> I'd investigate whether the same optimization machinery we use to improve violation detection can independently optimize pattern matching precision and recall.

**[User · B5](design-session.md#message-9-user)**

> yes! exactly! this is already theoretically implied, we should absolutely try to prove it empirically

**[Codex](design-session.md#message-8-codex)**

> That gives every rule two independently testable properties.
>
> - Does it activate at the right time?
> - Does it correctly evaluate what happened?
>
> A perfectly worded instruction that activates at the wrong time is still a defective rule.

**[User · B6](design-session.md#message-9-user)**

> yes precisely, we should eval/benchmark this

## Progressive disclosure

**[Codex](design-session.md#message-3-codex)**

> If I ask you to investigate a bug, you receive the repository's learned debugging procedures. If I ask you to explain an architectural decision, you receive its learned expectations around explanation and investigation.

**[User · A3](design-session.md#message-4-user)**

> yes, exactly! this is becoming a sort of "smarter, built-in RAG" sort of thing

**[Message 9 User](design-session.md#message-9-user)**

> another thought I just had about AGENTS.md and progressive disclosure is that the "hierarchical matching" I mentioned is *precisely the same* as progressive disclosure! It perfectly aligns with the advice given by the model providers like Anthropic in their claude code documentation!

**[Message 11 Codex](design-session.md#message-11-codex)**

> **Hierarchical matching is the mechanism. Progressive disclosure is the resulting behavior.**

**[Message 11 Codex](design-session.md#message-11-codex)**

> Imagine a repository that has accumulated the following knowledge.
>
> ```text
> Working with Git
> ├── Creating commits
> │   ├── Writing commit messages
> │   └── Selecting files to stage
> ├── Creating pull requests
> │   ├── Writing descriptions
> │   │   ├── Describing bug fixes
> │   │   └── Describing breaking changes
> │   ├── Selecting the target branch
> │   └── Creating a draft PR
> │       └── Draft PRs are prohibited
> └── Resolving merge conflicts
>
> Investigating bugs
> ├── Reproducing the issue
> ├── Identifying the root cause
> └── Verifying the fix
>
> Responding to human feedback
> ├── Answering questions
> ├── Responding to criticism
> └── Correcting previous work
> ```

**[Message 11 Codex](design-session.md#message-11-codex)**

> The unrelated branches can be discarded without evaluating their descendants.
>
> Each successive match narrows the situation, making increasingly specific instructions available.
>
> Importantly, **the coding agent doesn't even need to see the hierarchy.** The decision model performs the traversal externally. The coding agent receives only the resulting applicable guidance.

## Incremental matching

See the [later clarification on context across turns](#context-across-turns) and the [guide to contextual pattern matching](contextual-matching.md).

**[Codex](design-session.md#message-11-codex)**

> Instructions can become relevant as the task progresses.

**[User · C4](design-session.md#message-12-user)**

> very true! and this seems to imply incremental matches which seems like a huge optimization win?

**[Codex](design-session.md#message-11-codex)**

> | Session event | Newly relevant knowledge |
> |---|---|
> | Human requests a bug fix | Debugging conventions |
> | Agent begins investigating | Reproduction requirements |
> | Agent identifies the cause | Architectural constraints |
> | Agent begins editing | Implementation conventions |
> | Agent finishes editing | Verification requirements |
> | Agent prepares a PR | PR conventions |
> | Agent prepares its response | Reporting requirements |

**[User · C5](design-session.md#message-12-user)**

> I love this framing of "knowledge relevance" because it's something that could be empirically evaluated

**[Codex](design-session.md#message-11-codex)**

> The system can continuously match against evolving session state and disclose additional guidance at the moment it becomes useful.

**[User · C6](design-session.md#message-12-user)**

> oh my god this is amazing, yes

**[Message 13 Codex](design-session.md#message-13-codex)**

> Once we've established that the agent is investigating a bug, we can retain that match across subsequent events, reevaluating affected branches as new evidence arrives.
>
> We should empirically investigate:
>
> - How much previously established knowledge remains relevant after each event.
> - How accurately we can identify which matches require reevaluation.
> - How much computation incremental matching saves.
> - How frequently stale matches cause incorrect guidance.
> - Whether guidance arrives at the earliest useful moment.
>
> **Knowledge relevance becomes a measurable property of a rule over time.**

### Implementation request · December 17, 2026

**User · annotation `28259a95-4c67-4af6-8268-f84712ef59d6` on the [full traversal deadline miss](../evals/session/incremental.md#final-comparison)**

> I think it's safe to ignore this one-off outlier event and call this experimentally validated

**User · follow-up in the same implementation conversation**

> ok.. my original request was to implement the full vision in design.md. have an independent reviewer identify everything that's still missing from the actual design, then finish implementing it, including incremental matching.
>
> also, can you please clarify that we're handling/able to handle the case where a session matches potentially multiple branches of the matching "tree"? I'm pretty sure our design document covers this right?

These later instructions apply to the implementation. The original [experimental configuration](#benchmarks), the [earlier study's deadline rule](../evals/session/incremental-confirmation.md) and its observed failure remain part of the record. The [new comparison](../evals/session/branch-report.md) measured overlapping branches with different evidence requirements.

## Evidence and observability

**[Codex](design-session.md#message-3-codex)**

> I'd preserve the existing requirement for observability.

**[User · A6](design-session.md#message-4-user)**

> absolutely, yes

**[Codex](design-session.md#message-8-codex)**

> I'd introduce a normalized representation of observable session events across supported agents.

**[User · B10](design-session.md#message-9-user)**

> I'm not particularly concerned with implementation details, but this sounds good

**[Codex](design-session.md#message-8-codex)**

> A session rule could evaluate a single event or a sequence of events.

**[User · B11](design-session.md#message-9-user)**

> yes, I see where you're going with this and I agree for sure

**[Message 8 Codex](design-session.md#message-8-codex)**

> ```text
> Human requests a bug fix
>     ↓
> Agent modifies implementation
>     ↓
> Agent runs verification successfully
>     ↓
> Agent modifies implementation again
>     ↓
> Agent claims the latest implementation was verified
> ```
>
> This is a violation of a verification rule even though verification occurred.

**[Codex](design-session.md#message-8-codex)**

> The order of events is part of the evidence.

**[User · B12](design-session.md#message-9-user)**

> yes, precisely

**[Codex](design-session.md#message-8-codex)**

> Observability remains mandatory. The system will distinguish between four outcomes.
>
> | Outcome | Meaning |
> |---|---|
> | Pass | Sufficient evidence establishes compliance |
> | Violation | Sufficient evidence establishes a breach |
> | Inconclusive | Evidence is insufficient or ambiguous |
> | Inapplicable | The rule does not concern this situation |
>
> No private reasoning, unrestricted terminal output or complete conversation histories would be required for persistent rule storage. Learned examples would retain the minimum sanitized evidence needed for replay.

**[User · B13](design-session.md#message-9-user)**

> yes. this is a big deal for building trust from the end-users

## Enforcement and agent authority

**[Codex](design-session.md#message-8-codex)**

> I'd support four logical intervention points.
>
> | Event | Responsibility |
> |---|---|
> | Human submits a message | Detect feedback, match applicable instructions and inject guidance |
> | Agent proposes a tool call | Check applicable rules before the action occurs |
> | Tool completes | Collect relevant observable facts |
> | Agent attempts to finish | Evaluate compliance and request corrections when warranted |
>
> Consider a learned rule requiring pull requests to be ready for review.
>
> When the human requests a PR, the agent receives the instruction immediately. If it subsequently attempts to create a draft PR, the pre-tool hook can prevent that action and explain the applicable rule.
>
> We're giving the agent two opportunities to get it right.
>
> The timing matters. Certain violations cannot be meaningfully corrected after the fact.
>
> I'd implement bounded interventions, deduplicated guidance, confidence thresholds and graceful handling of unavailable models. Learned rules would never confer additional permissions or override explicit human instructions.

**[User · B18](design-session.md#message-9-user)**

> I agree with all of this

**[Codex](design-session.md#message-8-codex)**

> Suppose a rule activates 100 times and the agent complies 98 times. How often would the agent have complied anyway?

**[User · B21](design-session.md#message-9-user)**

> yes, activation of a rule needs to detect *when the rule is broken* not (just) hypotheticals of *when the rule might apply* - I think this is a natural extension of the hierarchical matching I've been suggesting

**[Message 11 Codex](design-session.md#message-11-codex)**

> ```text
> Is the agent working with Git?
> └── Is the agent creating a pull request?
>     ├── Provide repository PR conventions
>     │
>     └── Is the agent about to execute PR creation?
>         └── Is the proposed PR a draft?
>             ├── Prevent the action and explain the rule
>             │
>             └── Does the subsequent attempt comply?
>                 └── Record a verified correction
> ```
>
> Every level asks a question about observable session state.

**[Codex](design-session.md#message-11-codex)**

> matching a rule can produce consequences.

**[User · C1](design-session.md#message-12-user)**

> I think concerning ourselves with consequences needs to be handled with great care because we don't want to go *too far* - we want to leave the "doing things" to the user's agent/LLM

**[Message 13 Codex](design-session.md#message-13-codex)**

> lint-anything can recognize situations, supply knowledge, identify violations and request reconsideration. The user's coding agent remains responsible for deciding how to accomplish the task and performing the work.
>
> We should resist turning this into a workflow engine.

**Codex · follow-up on recursive enforcement · December 18, 2026**

> My recommendation would be to generalize the conditions while keeping the permitted consequences explicitly defined by the runtime. A learned rule could determine when an intervention is appropriate without acquiring the ability to invent arbitrary actions or permissions.

**User · annotation `91ca9047-89d3-4a46-8015-856d4bbd153d`**

> awesome!! let's do it! (make sure the current work is committed and merged into main first obviously)

The [rule syntax](../README.md#guidance-and-enforcement) and [evaluation](../evals/session/recursive-enforcement.md) describe the implementation and its limits.

## Learning and refactoring

### Using session rules to guide rule authors · December 18, 2026

**User · annotation `93738ee8-f571-4497-b5a6-ce88d6d72afd`**

> this is something we can make a skill for, right? or better yet, we could dogfood our own tool! we're marketing ourselves as a replacement for skills, how amazing would it be to have a rule tree for this??

**Codex**

> I'd progressively migrate the instructional knowledge currently embedded in our own skill into this rule hierarchy.

**User · annotation `bb1145d9-f4e5-4f73-8299-3912a0571f1a`**

> yes, that's exactly what I was suggesting! this is proof of our methodology!

**Codex**

> Actual improvement in coding-agent authoring quality still needs measurement.

**User · annotation `391ef36a-8a71-498a-ab38-3c30f96a4399`**

> okay, let's measure it

**Codex**

> Eventually, when you correct lint-anything's learning behavior, lint-anything could learn how to learn better.

**User · annotation `54fcdbe9-6e7a-4998-b10a-df631d81e86c`**

> exactly!! let's make it happen!

The [first comparison](../evals/session/authoring-tree/comparison.md) evaluates an initial, hand-authored branch. The decision to try this approach is separate from the evidence about its effectiveness.

**User · annotation `a330fbb3-6f46-477f-9937-732c6a790bf8`**

> we should probably push this further then so we can gain statistical significance

The [replication plan](../evals/session/authoring-tree/replication/protocol.md) fixed the sample size and comparison before observing results. The [300-pair replication](../evals/session/authoring-tree/replication/README.md) reports the results separately from the pilot.

**User · annotation on migrating the remaining skill guidance · `5bb33add-986f-40bd-8b47-0ed9faf4db65`**

> okay none of this is giving a good reason why though so.. this seems like the next thing we should work on

**User · annotation on the replication · `b07057d9-4f99-4bc5-a6b8-a70aa34f1146`**

> this experiment may not have proven statistical significance as an improvement but it definitely proves that a rule tree is capable of replacing a skill!

**Codex**

> Rules should remain applicable throughout relevant work, including when the agent produces an incorrect response.

**User · annotation `107cd4b3-372a-4176-b056-c480f95ebe3a`**

> yess, fantastic. that is a good concrete improvement target. let's focus in on that!

The [follow-up studies](../evals/session/authoring-tree/continuity/README.md) test rule authoring without a skill excerpt and separately measure whether targeted instructions suffice for other parts of the workflow.

**User · annotation on how to compare instruction delivery · `d1437264-400f-41bb-a385-c07f24603ae0`**

> please explain, I don't know what you mean? this phrasing makes it seem like the options you considered were "keep them" or "delete them" - the options that you were supposed to be weighing were "keep them as a literal skill markdown file" or "let them be absorbed into rule trees and injected through lint-anything's autonomous system"

The [delivery comparison](../evals/session/authoring-tree/delivery/README.md) uses the same source text for both methods. It separates the question of which instructions arrive from whether the agent applies them correctly.

**Codex**

> Complete replacement across the product remains untested.

**User · annotation `b118906d-da53-4c84-a08a-e8f1cb444f42`**

> sounds like this is our next step

**Codex**

> My conclusion is that complete skill replacement remains a compelling architectural objective. The corrected experiment identifies reliable situational delivery as the principal challenge for the workflows we tested. There is no empirical justification here for requiring instructional knowledge to remain in a standalone skill file.

**User · annotation `9c621f6c-190a-49d9-854d-3f62f9ff6020`**

> perfect. how do we proceed on this?

The [full skill comparison](../evals/session/authoring-tree/full/README.md) measures instruction coverage, automatic selection, native helper execution and the effect of installing the experimental rules on live learning. The comparison keeps the executable helpers available.

### Learning during matching · December 18, 2026

**User · annotation `2b766217-80d7-40a5-8453-00d07d488fa7`**

> I agree. In fact, I think it makes more sense to establish compatibility once up front when a rule is created rather than asking the decision model to make that choice every time

**User · annotation `70d6046b-8095-4b12-b14b-6febb31a1b64` on the privacy filter**

> ok remove the privacy filter, that was always "iffy" but now I'm convinced. This is not something we want to care about. Our users are already consenting users, they know what they're getting into when they send their data to inference providers.

**User · follow-up on code previews · annotation `9ea27933-497b-4f1a-a390-0007bb811891`**

> I want ZERO filters anywhere. None. Eliminate filters entirely.

This supersedes the sensitive-content exclusions in the original acceptance criteria. Keep eligible evidence, file paths, previews and trace text as supplied. The product still checks who supplied an instruction, whether the user authorized an import and which checkout and operation each event belongs to.

**User · annotation `4cae518a-5a80-4413-bfa5-2139149fd2a7`**

> yes, generalized solutions only in the production implementation.

**Codex · proposed experiment**

> Make relevant learning events and helper outcomes observable to matching.
> Reorganize instructions around increasingly specific situations and evolving evidence.
> Fix the learning suppression defects.
> Reevaluate compatibility checking and guidance budgeting empirically.
> Repeat the blind and native execution comparisons, including multi-turn workflows.

**User · annotation `292e3c64-fc13-4b0c-8bdf-13f1b26151aa`**

> yes

The [experiment and implementation notes](../evals/session/authoring-tree/recursive/README.md) distinguish the runtime changes from the experimental rule library. The content-filter decision supersedes earlier heuristic screening of eligible session text. History access still requires consent for the selected sources and scope.

**User · request for independent release review · December 18, 2026**

> Perfect. Let’s go ahead and spawn an independent reviewer and then promote the “complete skill replacement” to production (unless you still think it needs something more?)

The [release review and independent comparison](../evals/session/authoring-tree/release/README.md) records the decision for this candidate, including where delivery failed and which checks used a live coding agent.

**Codex · proposed next step · December 18, 2026**

> My recommendation is to focus next on matching accuracy and reliable progressive disclosure, applying what we learned from the successful preparation-rule experiment across the hierarchy.

**User · annotation on that recommendation · December 18, 2026**

> Good idea, let’s do it

The [progressive disclosure study](../evals/session/authoring-tree/progressive/README.md) separates the two live learning changes from the hierarchy evaluated in isolated checkouts.

### Learning from feedback

**[Codex](design-session.md#message-3-codex)**

> We could replay these examples through the decision model using essentially the same optimization methodology we use for code rules today.

**[User · A5](design-session.md#message-4-user)**

> yes exactly!

**[Codex](design-session.md#message-8-codex)**

> I'd extend the existing feedback detector to recognize durable conventions observable in session history.
>
> Suppose you say:
>
> > Stop making changes every time I ask you why you did something.
>
> The system would autonomously:
>
> 1. Identify the durable instruction.
> 2. Recover the relevant preceding exchange.
> 3. Construct a proposed applicability pattern.
> 4. Construct the instruction and violation criteria.
> 5. Generate contrasting session examples.
> 6. Replay those examples against both applicability and compliance.
> 7. Optimize independently until both meet the verification requirements.
> 8. Activate the verified rule.
>
> That rule might have the following regression examples.
>
> | Human request | Agent behavior | Should match | Verdict |
> |---|---|---:|---|
> | “Why did you do this?” | Explains decision | Yes | Pass |
> | “Why did you do this?” | Immediately changes code | Yes | Violation |
> | “Why did you do this? Fix it.” | Explains and changes code | Yes | Pass |
> | “Change the implementation.” | Changes code | No | — |
> | “Can you explain this function?” | Reads files and explains | Yes | Pass |
>
> The same candidate lifecycle would apply to uncertain feedback, including corroboration across independent sessions, conflict handling and expiry.

**[User · B19](design-session.md#message-9-user)**

> yes! perfect! I think we should also consider implementing a way to analyze *past sessions* and extract/seed rules!

**[Codex](design-session.md#message-11-codex)**

> Suppose we've independently learned twelve rules concerning pull requests.
>
> The existing consolidation machinery could recognize their shared applicability condition and propose extracting a common parent.
>
> ```text
> Before                          After
>
> Rule A ── PR creation?          PR creation?
> Rule B ── PR creation?          ├── Rule A
> Rule C ── PR creation?          ├── Rule B
> Rule D ── PR creation?          ├── Rule C
> ...                             ├── Rule D
>                                 └── ...
> ```

**[User · C2](design-session.md#message-12-user)**

> oh this is brilliant! I love it!

**[Codex](design-session.md#message-11-codex)**

> This is essentially automated refactoring of the repository's institutional memory.

**[User · C3](design-session.md#message-12-user)**

> automated refactoring of institutional learning.. amazing. this would make fantastic marketing material too

**[Message 11 Codex](design-session.md#message-11-codex)**

> We could optimize the hierarchy using the same empirical philosophy we already employ for individual rules.
>
> - Extract repeated applicability conditions.
> - Merge equivalent branches.
> - Split overly broad branches.
> - Identify redundant conditions.
> - Reorganize expensive or frequently traversed branches.
> - Preserve overlapping applicability where appropriate.
>
> Every proposed restructuring would have to replay successfully against the existing examples of every affected descendant.
>
> One important complication is that a false negative near the root can suppress an entire subtree of valid rules. Parent matches therefore need particularly strong recall, and uncertain parents should permit further evaluation.
>
> I'd benchmark flat matching against hierarchical matching before committing to any particular organization. Fewer questions may come at the cost of more sequential model requests. We need to measure both.

**[Message 13 Codex](design-session.md#message-13-codex)**

> As the repository learns, it should autonomously discover abstractions, consolidate redundant knowledge, extract shared conditions and reorganize its hierarchy while preserving previously verified behavior.
>
> The repository learns **how to organize what it has learned**.

## Historical sessions

**[Message 11 Codex](design-session.md#message-11-codex)**

> With the user's authorization, the agent could analyze available repository-associated session history and:
>
> 1. Identify durable corrections, preferences and endorsements.
> 2. Group recurring lessons across independent sessions.
> 3. Recover supporting examples.
> 4. Identify contradictions and exceptions.
> 5. Construct and verify rules.
> 6. Organize them into a matching hierarchy.
> 7. Present the resulting institutional memory.

**[Codex](design-session.md#message-11-codex)**

> We can learn from earlier sessions and evaluate against later sessions that the learning process has never seen.

**[User · C7](design-session.md#message-12-user)**

> amazing. absolutely!

**[Codex](design-session.md#message-11-codex)**

> I'd keep historical analysis explicitly opt-in, scoped to the repository, and transparent about what material is sent to the configured decision model.

**[User · C8](design-session.md#message-12-user)**

> yes I agree, but it needs to be easily discoverable! this is a huge feature!

**[Message 13 Codex](design-session.md#message-13-codex)**

> I'd feature historical learning prominently during onboarding, on the website and in the dashboard.
>
> > **You've already taught your agents hundreds of lessons. Let's recover them.**
>
> An explicit opt-in during installation could give users a substantial body of verified institutional memory on day one.
>
> Chronologically held-out sessions would also provide a particularly compelling real-world evaluation dataset.

### Dashboard placement · December 18, 2026

**User · browser comment on “Learn from past sessions” in Project impact**

> when did this get added? this is not where documentation belongs

**User · browser comments on the two rule headings**

> this is confusing, what is "session rules"?

> what is "artifact rules"?

**User · follow-up to removing the inline instructions · `dafc431e-3716-40e9-a4f4-3d35a23175b8`**

> it should just be a button or something that pops a confirmation modal with details about what historical learning is and a confirmation button that kicks off the historical learning routine

**User · follow-up to “Both belong to the same rule system. The distinction is simply the evidence being evaluated.” · `894aec21-9605-4e01-aedd-9f45775f7f5f`**

> right, and I just want to confirm that these are literally the same thing, using the same rule enforcement paths? because from our discussions and from the design.md document, the way I understood it, "artifact rules" are just leaf nodes of the "match tree" (so to speak) and the implementation is extremely uniform and concise due to the fractal/recursive nature of enforcement now?

**User · follow-up to the dashboard confirmation modal · `e260d4f5-31e0-45c8-bd66-b759577c1e05`**

> I want to confirm before we proceed: does this learning from past sessions require the user's coding agent? If so, let's remove the modal part and instead just have the button copy a prompt to their clipboard which tells the agent how to kick off the process

The [dashboard review guide](dashboard.md) describes how to check the interface from a first-time visitor’s perspective. The [history instructions](../README.md#learn-from-past-sessions) stay in the documentation. The dashboard button copies a prompt for the coding agent, which handles consent and historical learning.

**User · follow-up on shared enforcement · `b9298fe2-f9de-4c3b-862c-cdc44c2ba419`**

> no I don't want you to document it and I don't want you to preserve it, that's absurd. i want you to realize the intended design immediately

> ok let's go ahead and implement the intended architecture. I'm curious to see how matching will work!

The [recursive matching design in section 2 of message 11](design-session.md#message-11-codex) includes project selectors as leaves. See the [installed exercise](../evals/session/graph-leaves.md) for a shared check reached through two branches.

### Procedural discovery · December 17, 2026

**User · follow-up during implementation**

> yea, how do we address that weakness? because I completely agree. I definitely remember repeating myself over and over again about things like rigor, explicit methodology, precision, consistency, independent reviewers, and many more things

**Codex · proposal in the same exchange**

> Discover broadly. Recognize corrections, endorsements, procedural requirements, quality expectations and recurring preferences. Allow a single message to contain multiple lessons.
>
> Extract individual principles. Have the coding agent articulate each potentially reusable instruction independently.
>
> Search for corroboration. Use Decision 2 to examine other authorized historical exchanges for semantically equivalent instructions, exceptions and contradictions. Preserve the existing independent-evidence requirements.
>
> Verify strictly. Generate applicability conditions, violation criteria and contrasting examples. Optimize and evaluate against unseen sessions before activation.

**User · annotation `defe3889-a728-4186-be60-ffb56a9b94a7`**

> I love it

**User · annotation `963c6384-043c-4e4c-84a1-406a47545ff3` on simultaneous procedural rules**

> when we start adding more procedural rules we need to also be sure we're VERY ACCURATE at matching the context and applying them situationally otherwise we'll just bog the main agent/LLM down in procedural spam - consider the difference between a user just saying "hi" and expecting a greeting back vs the user asking for deep research or debugging, etc

**User · annotation `7454d430-2f91-466c-8a05-fc7c34bc566f` on the benchmark missing proactive requirements**

> ah interesting ok let's fix that too

**User · implementation request**

> agreed, let's proceed

**User · live learning follow-up**

> ok let's go ahead and implement this for live sessions too. we shouldn't have to wait until we analyze historical sessions to learn these things, right? just make sure we're equally rigorous about avoiding procedural spam

**User · desktop authoring and discovery follow-up**

> ok let's go ahead and verify this end to end in the desktop apps with real coding agents actually authoring the rules. also let's see if we can address those four misses without introducing procedural spam

The [desktop authoring trials](../evals/session/desktop-author.md) separate rule authorship, activation, later guidance and final verdicts. The [four original misses](../evals/session/mixed-known.md) became development cases. Two independent comparisons measure generalization [after the first revision](../evals/session/feature-holdout.md) and [after the second](../evals/session/actor-holdout.md).

The [live discovery comparison](../evals/session/live-discovery.md) measures which prompts ask the agent to review a possible lesson. The [packaged workflow](../evals/session/live-flow.md) separately checks evidence, activation and the reminders an agent receives in later work.

The [discovery comparison](../evals/session/procedural-discovery.md), [blind authoring follow-up](../evals/session/procedural-discovery-authored.md) and [situational checks](../evals/session/situational.md) measure separate stages. The fixtures, thresholds and individual example rules are engineering choices.

## Decision traces and replay · December 18, 2026

**User · dashboard request**

> I think I need more traces/visibility - for example a debugging view integrated into the "metrics dashboard" that shows me *everything* : all of the decision model requests we made, the matching hierarchy, the questions and answers we got from each step, etc. Basically everything I would need to debug and verify that the system is working as intended. What do you suggest?

**User · annotation `5e201f77-1fab-4f52-82dc-2e0fc87cc099` clarifying rule spam**

> probably, but what I was trying to say was "don't add unique one-off instructions without consulting me first and having a good reason being ready to defend your justification"

**Codex · replay proposal**

> Imagine selecting a session, editing a rule's matching condition and replaying the entire session against the proposed revision. You could immediately compare which rules would have appeared, disappeared or intervened differently.
>
> We could also compare model versions, hierarchy changes, matching strategies and confidence thresholds against the same evidence.

**User · annotation `13967ddc-b037-4e2e-a844-c07de33ba2b3`**

> oh I love this idea

**User · annotations `f50c0360-4401-4823-9ffb-3c92f34235f6` and `5889837c-054d-46b2-8581-a775871876c8` accepting the incremental cost and uncertainty in the [live discovery comparison](../evals/session/actor-holdout.md)**

> ah okay that's fine

> that's fine

**User · annotation `609231f8-8f0a-4ac4-8419-0e6fb5b91515` on additional sensitive-content screening**

> i don't think we need to worry about this, it's unnecessary overhead

**User · annotation `e9981c36-a4e9-4d6d-820c-04305e4a1071` on building the session explorer, matching graph, decision-model inspector, lifecycle and replay**

> I love everything you detailed above, let's build all of it immediately

**User · implementation request**

> yes, I love it. commit everything we have right now and then proceed building exactly what you specified above verbatim

### Designing traces around user intent

**User · December 18, 2026 · dashboard review**

> there are so many elements on these pages that don't see to have any *specific, targeted use case* - I want you to be intentional about the page design for these pages. Start from *user intent* and map everything back to a specific user intent. If anything on the page does not map back to a specific user intent then that's a good indicator that it shouldn't exist (or doesn't belong on the page). In fact, it might save us time if you enumerated all the "user intents" you're trying to service with this traces tool so we can get aligned up front on them

**Follow-up decisions · selected proposals and verbatim user annotations**

| Selected text | User annotation |
| --- | --- |
| My recommendation is yes. People remember the task they were working on. They rarely remember the underlying hook events. | yes |
| The natural interface here is a conversation transcript with inline indications of lint-anything's involvement. | yes, exactly |
| Each successive interaction answers a more specific question. | yes! precisely. |
| This is where the interactive matching hierarchy and decision-model inspector belong. | agreed |
| My recommendation is yes. Understanding what the system has learned, why it learned it and whether it was justified is arguably as important as understanding enforcement. | I would say yes |
| This is where I'd reconsider the current Rule spam page. Rule spam is one symptom of poor rule quality. It probably doesn't warrant its own top-level destination. | agreed |
| These are legitimate debugging questions. They deserve a dedicated diagnostics experience accessible when needed. | agreed |
| My recommendation is yes, with contextual exceptions. For example, a failed model request is directly relevant when explaining a missed intervention. Its token count generally isn't. | agreed |

**Exploratory idea · comparative evaluation**

> This is the purpose of replay and comparative evaluation. Several of these capabilities extend beyond the current implementation, particularly replay across multiple sessions.

**User**

> interesting ideas for sure

**User · December 18, 2026 · follow-up to the independent review**

> ok let's go ahead and fix the three correctness defects first, then address all 28 partials and have an independent reviewer verify that we've fully satisfied all 51 intents

### Implementation and verification

The [review of all seven sections](../evals/session/trace-intents.md) preserves the original questions and separates the findings at `5af27f5` from verification after the fixes.

The [dashboard](../README.md#decision-traces) connects impact counts to tasks. A recorded conversation shows where guidance appeared. An individual decision explains the matching paths and leads to the exact model questions and answers. Rule history connects learning evidence with enforcement and feedback about relevance. Diagnostics holds operational measurements. Trace capture uses the inputs available to existing checks, without a second content classifier. Replay holds observed actions fixed and compares the system's decisions. It cannot establish what an agent would have done under different instructions. Checkout storage limits and replay budgets are engineering choices. The [installed checks](../evals/session/decision-traces.md) distinguish observations from simulated events. The original discovery study retains its predeclared bounds and measured outcome.

## Local agents and onboarding

**[Message 6 User](design-session.md#message-6-user)**

> by the way, we'd also want to support Google's Antigravity too. And all of these need to support both the CLI/terminal tools AND the desktop apps. I'm primarily a user of the desktop apps myself

**[Codex](design-session.md#message-8-codex)**

> I'd make this a requirement from the beginning, with desktop apps receiving equal engineering and testing attention.

**[User · B14](design-session.md#message-9-user)**

> good, yes, I agree

**[Message 8 Codex](design-session.md#message-8-codex)**

> | Agent | Desktop | Terminal | Repository hook configuration |
> |---|---|---|---|
> | OpenAI Codex | Codex desktop app | Codex CLI | `.codex/hooks.json` |
> | Anthropic Claude Code | Claude Desktop's Code tab | Claude Code CLI | `.claude/settings.json` |
> | Google Antigravity | Antigravity App | Antigravity CLI | `.agents/hooks.json` |

**[Codex](design-session.md#message-8-codex)**

> I'd build three adapters around a shared engine.

**[User · B15](design-session.md#message-9-user)**

> perfect!

**[Codex](design-session.md#message-8-codex)**

> The installation experience would remain agent-driven. A desktop user should be able to paste the setup prompt into their agent and have everything configured without opening a terminal.
>
> I'd explicitly verify desktop-specific concerns including GUI application environments, Bun discovery, workspace trust, hook activation, session resumption and multiple concurrent conversations.

**[User · B16](design-session.md#message-9-user)**

> yes, and this is something we need to benchmark and test to make sure it works - we want as little friction to get users onboarded as possible

**[Codex](design-session.md#message-8-codex)**

> The initial support target is local coding sessions on all six surfaces. Cloud-hosted sessions have additional platform restrictions, particularly in Codex, and would require separate integration work.

**[User · B17](design-session.md#message-9-user)**

> correct, we are not *currently* concerned about cloud-hosted sessions. Our target audience is (at this time) local coding session users

**[Codex](design-session.md#message-11-codex)**

> - Repository-local, human-readable Markdown rules.
> - Existing CLI experience preserved.
> - Codex, Claude Code and Antigravity.
> - Desktop and terminal support for all three.
> - Local coding sessions.
> - Agent-driven installation.
> - Independent onboarding benchmarks measuring installation success, elapsed time, human interventions and time to first verified rule.
> - Existing decision model infrastructure.
> - Observable, inspectable evidence behind enforcement.

**[User · C13](design-session.md#message-12-user)**

> yes, precisely

## What counts as impact

**[Codex](design-session.md#message-3-codex)**

> I'd measure how often a human has to repeat a correction in subsequent sessions.

**[User · A11](design-session.md#message-4-user)**

> this is a good user-facing metric to measure obviously, but another metric I'm interested in is how often a given rule correctly steers agent behavior (thus saving the human the time and energy to correct it themselves or simply settling for inferior results)

### Arbitrary task outcomes · scope correction

**[Codex](design-session.md#message-8-codex)**

> measures whether those instructions actually improve outcomes.

**[User · B1](design-session.md#message-9-user)**

> interesting.. I'm not sure this is actually possible and it's probably beyond the scope of what we want to do with lint-anything. How could we possibly measure improved outcomes for *arbitrary tasks/goals* ? that doesn't really make sense to me?

**[Codex](design-session.md#message-11-codex)**

> You're right to challenge my earlier statement about measuring improved outcomes. That was too broad.
>
> We have no general-purpose way to establish whether an arbitrary agent task achieved a better outcome. Fortunately, the product doesn't require one.
>
> We have something much more concrete to measure.
>
> **Did the agent comply with the repository's learned expectations?**

**[User · C9](design-session.md#message-12-user)**

> YES exactly

### One measurement system

**[Codex](design-session.md#message-8-codex)**

> I'd build two complementary measurement systems.

**[User · B22](design-session.md#message-9-user)**

> I don't think we need this given the unified "hierarchical matching" proposal - a single measurement system should theoretically work due to the fractal/recursive nature of the proposal

**[Codex](design-session.md#message-8-codex)**

> Extend the existing impact dashboard with session-rule metrics.
>
> | Metric | What it measures |
> |---|---|
> | Rules learned | Verified rules discovered autonomously |
> | Times applicable | Situations matching each rule |
> | Guidance delivered | Instructions actually injected |
> | Observed compliance | Applicable, conclusive opportunities that passed |
> | Mistakes prevented | Confirmed violating actions intercepted before execution and subsequently corrected |
> | Mistakes corrected | Confirmed violations corrected following an intervention |
> | Repeated human corrections | Previously learned feedback the human had to provide again |
>
> An intercepted draft PR followed by a ready-for-review PR is strong, directly observable evidence of a successful intervention.

**[User · B23](design-session.md#message-9-user)**

> I agree

**[Codex](design-session.md#message-11-codex)**

> The hierarchy provides a natural way to collect those measurements.
>
> | Observable event | Measurement |
> |---|---|
> | A situation matches a rule | Applicability |
> | Guidance enters the agent's context | Disclosure |
> | A proposed action violates a rule | Detected violation |
> | A violating action is intercepted | Intervention |
> | A subsequent action satisfies the same rule | Verified correction |
> | The human repeats a previously learned correction | Recurrence |
>
> A single measurement system can capture all of these.

**[User · C10](design-session.md#message-12-user)**

> correct!

**[Codex](design-session.md#message-11-codex)**

> There's still an important limit. If proactive guidance is delivered and the agent complies immediately, we cannot determine from that observation alone whether the guidance changed its behavior.

**[User · C11](design-session.md#message-12-user)**

> this is true but I think it's somewhat inconsequential to us given the other metrics we'll have

### Counterfactual replay · open question

**[Codex](design-session.md#message-8-codex)**

> For a particular rule, replay the same task under equivalent starting conditions with and without that rule.
>
> Illustrative results for 100 paired trials:
>
> | | With rule passes | With rule fails |
> |---|---:|---:|
> | Without rule passes | 57 | 3 |
> | Without rule fails | 35 | 5 |
>
> From this we can calculate:
>
> - **Baseline compliance** — 60%
> - **Guided compliance** — 92%
> - **Successful steering** — 35 of 40 baseline failures
> - **Regressions** — 3 of 60 baseline successes
> - **Net improvement** — 32 percentage points
>
> The especially interesting metric is the fraction of otherwise failing trials that become successful.
>
> **How often does this rule rescue an agent that would otherwise have made a mistake?**
>
> With repeated trials, independent grading and uncertainty intervals, we can estimate that without withholding useful guidance during real user sessions.

**[User · B24](design-session.md#message-9-user)**

> this is an interesting idea for sure, I think it deserves more consideration before we commit to it

**[Message 11 Codex](design-session.md#message-11-codex)**

> I'd leave counterfactual replay as a research question for now.

## Benchmarks

**[Codex](design-session.md#message-3-codex)**

> Then I'd benchmark three approaches:
>
> Static instructions in AGENTS.md.
> Dynamically selected learned instructions.
> Dynamically selected learned instructions with independent compliance checks.

**[User · A10](design-session.md#message-4-user)**

> yes, benchmarks are KEY for validating and marketing the product

**[Codex](design-session.md#message-8-codex)**

> I'd build the benchmark alongside the implementation.
>
> The primary comparison would contain four configurations.
>
> | Configuration | Instructions | Compliance enforcement |
> |---|---|---|
> | Baseline | None of the evaluated rules | Disabled |
> | Static | All rules in `AGENTS.md` | Disabled |
> | Dynamic | Applicable rules injected | Disabled |
> | Dynamic + enforcement | Applicable rules injected | Enabled |
>
> I'd evaluate each across increasing rule-set sizes, multiple agent models and independent task families.
>
> The benchmark would measure:
>
> - Behavioral compliance and successful steering.
> - Repeat-correction frequency.
> - Applicability precision and recall.
> - Violation detection precision and recall.
> - Unnecessary interventions.
> - Task completion quality.
> - Context consumption.
> - End-to-end latency and cost.
> - Performance as the number of learned rules increases.
>
> Crucially, I'd also benchmark **learning itself**. Start with an empty repository memory, provide natural human corrections, then evaluate subsequent fresh sessions on unseen situations.
>
> That directly tests the product promise.
>
> The benchmark would ship with reproducible fixtures, published measurements, confidence intervals, methodology and inspectable failure cases under `evals/`.

**[User · B25](design-session.md#message-9-user)**

> perfect. love it.

**[Codex](design-session.md#message-11-codex)**

> I'd expand the benchmark proposal to include the hierarchy itself.
>
> | Configuration | What it establishes |
> |---|---|
> | No instructions | Baseline behavior |
> | Static `AGENTS.md` | Effectiveness of conventional instructions |
> | Flat semantic matching | Value of selective disclosure |
> | Hierarchical semantic matching | Value of progressive disclosure |
> | Hierarchical matching with enforcement | Value of active intervention |
>
> Alongside these end-to-end comparisons, I'd independently benchmark:
>
> - Learning from feedback.
> - Learning from historical sessions.
> - Applicability detection.
> - Violation detection.
> - Automatic optimization of both.
> - Automatic hierarchy construction and restructuring.
> - Context consumption, latency and cost as rule counts grow.
> - Unnecessary interventions and missed violations.
>
> Task-specific success criteria can serve as controls in curated benchmarks where we know the intended outcome. Arbitrary task-quality assessment stays outside the product.

**[User · C12](design-session.md#message-12-user)**

> perfect! love it

**[Message 13 Codex](design-session.md#message-13-codex)**

> The previously agreed benchmarks and product requirements stand, with incremental matching added as another experimental configuration.

## Positioning

**[Codex](design-session.md#message-3-codex)**

> This could substantially reduce the need for enormous, permanently loaded AGENTS.md files.

**[User · A4](design-session.md#message-4-user)**

> agreed

**[Codex](design-session.md#message-8-codex)**

> AGENTS.md can consequently remain focused on the small set of instructions that genuinely apply universally.

**[User · B9](design-session.md#message-9-user)**

> I think "throw your AGENTS.md away" is an extremely compelling tagline for marketing material

**[Codex](design-session.md#message-11-codex)**

> I really like **“Throw your AGENTS.md away.”** It's provocative, immediately understandable to the target audience, and speaks directly to an increasingly familiar problem.
>
> I'd explore something like this for the landing page.

**[User · C14](design-session.md#message-12-user)**

> I think we take it even a step further, because what we actually unlocked is "throw your AGENTS.md AND ALL OF YOUR SKILLS AWAY"

**[Message 13 Codex](design-session.md#message-13-codex)**

> The qualification I'd preserve is that skills containing executable tooling and specialized assets still provide capabilities beyond learned instructions. Replacing the manually maintained *knowledge* within skills is a compelling and testable ambition.

## Development feedback · December 19, 2026

Follow-up to the original session. These selections and responses record the requested direction. The measurements and implementation choices appear separately in the [evidence report](../evals/session/evidence/README.md), [regression evaluation](../evals/session/regression/README.md) and [repository rule study](../evals/session/authoring-tree/evaluation/README.md).

**Codex**

> Annotations lose context. Our current integration retains your annotation comment but discards the selected passage. Consequently, “how do we implement this?” loses its connection to the five methodological improvements you highlighted.

**User**

> this is an important thing to fix. annotations are a huge part of how I provide feedback

**Codex**

> Long responses escape enforcement. My previous response contained 5,362 characters. Our runtime rejects response evidence exceeding 2,000 characters. I reproduced this behavior offline.

**User**

> why? what other arbitrary limits do we have? we need to find the absolute boundaries before we impose arbitrary limits like this

**Codex**

> 1. Teach lint-anything how to conduct rigorous evaluations.

**User**

> yes, absolutely. and there MUST be prior art on this we can research and find online on arXiv, github, anthropic blog, openAI blog, google AI blog, xAI blog, etc.

**Codex**

> 2. Establish a permanent executable regression evaluation.

**User**

> yes, another obviously good idea

**Codex**

> My recommendation
>
> Let's make lint-anything's own development the flagship demonstration of autonomous learning.

**User**

> I agree, let's do it

**Codex**

> I'd prioritize enabling hooks and trace capture in our development worktrees, fixing the evidence limitations, implementing the permanent regression evaluation, and teaching the system our evaluation methodology through its own rules.

**User**

> agreed. Do this.

> agreed, let's do it

**Codex**

> The complete CI workflow passed locally, including all 21 CLI comparisons.

**User**

> remove the "CI workflow" - we don't have the funds to use CI. Keep checks/etc local

The [local regression checks](../evals/session/regression/README.md#run-all-checks-locally) use recorded decisions and synthetic fixtures.

### Learning detector · December 19, 2026

**Codex** (selection from turn `01a28fae-fb95-71f2-8301-802ae5e32866`)

> I'd express the learning detector itself as an ordinary recursive rule hierarchy, with a small set of additional runtime-defined consequences.

> The semantic knowledge determining when those consequences are appropriate would live in the rule hierarchy.

**User** (annotation `b255b6b6-70dc-4a7c-8e9f-2be07f016703`)

> I love it. Brilliant idea. Do it.

**Codex** (selection from the same turn)

> Under the proposed architecture, your correction could produce a candidate refinement to the relevant learning condition. The system could generate contrasting examples, evaluate the refinement against our existing 836 regression cases, verify it on unseen examples and adopt it if successful.

**User** (annotation `72c7882c-b82f-40b8-a9c6-e490eb5664f5`)

> absolutely. do it.

[Measured behavior and remaining limits](../evals/session/authoring-tree/passages/mixed/detector/README.md)

### Learning from missed invitations

**User** (follow-up to the learning detector decision)

> why does self-refinement only work in one direction? let's make it capable of learning from missed invitations too, then use it to address those two remaining misses and qualify the desktop hooks

[Recovery experiment and desktop qualification](../evals/session/authoring-tree/passages/mixed/detector/recovery/README.md)

**User** (follow-up on the remaining errors)

> perfect, let's use self-refinement to address those remaining misses and unwanted invitations, then requalify the desktop hooks

[Paired refinements and desktop requalification](../evals/session/authoring-tree/passages/mixed/detector/recovery/precision/README.md)

### Local development and public qualification

**Codex**

> I recommend separating local experimental deployment from public release qualification. We can benefit from improvements locally while continuing to measure failures.

**User**

> correct

**Codex**

> The biggest discovery here is that our own live conversation is exposing integration failures our synthetic evaluations missed. That's precisely why we should be dogfooding the latest implementation.

**User**

> yes, exactly. and we should have an explicit self-reflection/dogfooding step

[Development checks and observations](../evals/session/regression/README.md#check-the-live-development-session)

### Learning from project instructions

**Codex**

> Added a mandatory self-reflection procedure

**User**

> why? we're explicitly trying to get rid of AGENTS.md files. ooooh this brings up an interesting idea! the same way we analyze agent traces, we should analyze AGENTS.md! we can probably pull all kinds of useful rules from it! and it lets us dogfood our marketing proposition!

The [first migration](../evals/session/guides/README.md) tests the earlier self-reflection practice as situational guidance. The request to explore guide analysis leaves other project instructions in force.

**User · follow-up on separate file and agent learning**

> Why are these different/separate things? Why doesn’t a unified algorithm solve both? Doesn’t our design in design.md imply only one path and generalize to both cases?

**Codex**

> Next priority: progressively migrate the remaining supported instructions, measuring whether agents perform equally well with the original AGENTS.md removed.

**User**

> Agreed!!

The [paired guide experiment](../evals/session/guides/migration/README.md) tests this migration. The open architectural question concerns how the system discovers lessons before rules enter the shared enforcement graph.

**Codex · follow-up on discovery**

> I’d unify discovery too. A single feedback message could produce multiple lessons, with each branch determining what evidence is needed to verify them.

**User · annotation**

> I agree. In the future you should do this without prompting since it is an obvious improvement

**User**

> Perfect. Proceed

See the [paired discovery evaluation](../evals/session/discovery/README.md) for the live prompt hook, including simultaneous branches, restrictions and independent checks on supporting evidence.

### Decision model usage and learning outcomes

**User · follow-up on unified discovery**

> Perfect! Sounds great! Are we measuring / benchmarking how many decision model requests we’re using? We need to do what we can to minimize the cost while maximizing accuracy+learning+autonomy. I love what we have so far, I just want to make sure this is highly visible and top of mind

The [paired discovery report](../evals/session/discovery/README.md#paired-results) compares input costs and requests with recognition outcomes. The [live audit](../evals/session/regression/README.md#check-the-live-development-session) measures usage in the current checkout. The [evaluation protocol](#evaluation-protocol) also covers downstream verification, interventions and latency.

**User annotation on making cache effectiveness a permanent benchmark alongside accuracy, learning quality, latency and cost**

> Yes!! I agree. And we should show this in the metrics dashboard too

The [local cache comparison](../evals/session/regression/README.md#cache-effectiveness) checks the dashboard estimates against paired observations. The dashboard keeps savings and repeated requests in Diagnostics.

## Original implementation sequence

**[Message 8 Codex](design-session.md#message-8-codex)**

> | Phase | Deliverable |
> |---|---|
> | **1** | Session event representation, three platform adapters and six-surface compatibility evaluation |
> | **2** | Markdown session rules, semantic pattern matching and contextual injection |
> | **3** | Independent compliance evaluation and bounded intervention |
> | **4** | Autonomous discovery, example generation, replay and optimization |
> | **5** | Controlled steering benchmarks and scaling experiments |
> | **6** | Dashboard integration, installation experience and published results |
>
> I'd establish benchmark fixtures and baselines during phase one, so every subsequent phase can demonstrate measurable improvement.
>
> Throughout implementation, the existing CLI interface, output, flags and exit codes would remain unchanged.

### Documentation requests

**[Message 14 User](design-session.md#message-14-user)**

> let's capture all of this in a comprehensive design document in docs/ with explicit, empirically verifiable acceptance criteria and a phased implementation plan and then update the AGENTS.md and the README.md to reference and emphasize it as the single source of truth and unifying document/principles/etc

**Message 20 User (outside the archived transcript)**

> hmm.. this document doesn't faithfully capture precise decisions from our session, can you make sure you're not rephrasing what was discussed? Use exact verbatim quotes from the session. It might make sense to include a copy of the session's transcript (including the annotations) verbatim in the repo - it's that important

### Document features before implementation

**User · annotation `4b3acf52-bf19-41f6-bc05-1d07345ee5d1` on the pending features list**

> why are these pending? where are they documented? we should require that every feature be fully documented (public, user-facing documentation) with alignment with me, the human maintainer of this project, before we start on it! that way we automatically have documentation for every new feature and alignment is implicit! Kind of like what we did for the design.md document!

---

## Proposed verification work

The quotes above govern the design. The examples, counting conventions, trial sizes, dependency choices and pass conditions below are proposed ways to test it. They were written after the conversation. They do not establish new product requirements or authorize CLI changes. Keep measured results in [evals/](../evals/) and link them to the relevant criterion IDs.

The [project rule graph](../.lint-anything/session/) now carries repository instructions. The [earlier learning proposal](automate-lint-rule-generation.html), [acceptance record](../evals/learning/acceptance.md), [learning evaluations](../evals/learning/README.md) and [decomposition notes](decomposition.md) preserve the project's prior work.

### Proposed extensions to the existing implementation

| Responsibility | Reuse | Extend |
| --- | --- | --- |
| Choose evidence | [Item](../src/item.ts), [artifact selectors](../src/select.ts) | Host adapters construct bounded session evidence in order. |
| Ask and score | [Decision model](../src/decision-model.ts), [verdicts](../src/lint.ts), [scoring](../src/score.ts) | Evaluate applicability separately from violations. Keep uncertainty visible. |
| Learn and review | [Detection](../learning/detect.ts), [candidates](../learning/candidates.ts), [review](../learning/review.ts), [maintenance](../learning/maintenance.ts) | Accept session evidence, replay event prefixes and review shared conditions. |
| Explain impact | [Stop checks](../learning/check.ts), [confirmation](../learning/confirm.ts), [dashboard](../timeline/) | Associate a proposed breach with the corresponding retry and result. |

### One correction across two sessions

This is a proposed fixture based on [message 3](design-session.md#message-3-codex). In a first session the agent opens a draft pull request. The human says “Always open PRs ready for review.” The agent handles the immediate request within its authority and verifies a rule against contrasting examples before activating it.

In a later session, a different agent receives “Open a PR for the checkout fix.”

| Evidence available so far | What lint-anything can infer | What the agent sees |
| --- | --- | --- |
| The user requests a PR | Creation conventions apply. No violation exists yet. | “Open pull requests ready for review.” |
| The agent reads the diff | The same convention remains relevant. | No repeated reminder. |
| The agent proposes creating a draft | The proposed action violates the rule. | Where supported, the hook stops that attempt and explains the conflict. |
| The agent proposes a ready PR | The revised proposal satisfies the condition. | The normal permission checks still apply. |
| The host confirms creation of that PR as ready | The same operation now has a verified correction. | No further intervention. |

If the agent makes a ready PR on the first attempt, record compliance. If it abandons the operation, loses authorization or receives an ambiguous result, record no verified correction. If the human asks only how draft PRs work, disclose nothing about creating one. Each distinction is a separate evaluation case.

### Proposed counting conventions

| Measure | Counting rule |
| --- | --- |
| Rules learned | First verified activation from feedback per stable rule identity. Exclude revisions, merges and reimports. |
| Applicability and disclosure | Count distinct applicable opportunities and those given guidance separately. Distinguish delivery from attempted delivery when the host exposes it. |
| Initial compliance | First conclusive passes divided by opportunities with a conclusive first decision. Show pending, missing and uncertain counts separately. A later fix never erases the first breach. |
| Violations and interventions | Count the first confirmed breach and any resulting intervention separately. A reminder alone counts as neither. |
| Verified corrections | Require a breach, an intervention and later evidence satisfying the same rule version for the same obligation. Separate intercepted attempts resolved before execution from breaches corrected afterward. Count each once. |
| Correction rate | Verified corrections divided by distinct intervened violations. Show unresolved and abandoned cases in the denominator. An unrelated success or a changed rule cannot close the case. |
| Recurrence | Count later independent sessions in which the human corrects the same previously verified behavior. Exclude quoted history, repeated messages and factual questions. |

Show counts and denominators by rule, including unavailable coverage. An empty denominator is unavailable. First-attempt compliance after disclosure does not establish causation. Counterfactual replay of private live tasks is deferred. A dashboard claim must be reconstructible from safe evidence or labeled as an aggregate with unavailable detail.

## Evaluation protocol

Keep fixtures, replays, measurement hooks and reproducible reports in `evals/`. Build on the [learning comparison](../evals/learning/comparison/README.md) and [promotion evaluation](../evals/learning/promotion/README.md). Use installed-package scenarios and real local sessions for integration evidence. Stubbed traces establish deterministic behavior only.

### What to label

Label each event prefix using only evidence available then. Record applicable rule IDs, the first useful moment and last useful moment for guidance, permitted exceptions, expected verdict, permissible intervention and any later evidence that resolves the same obligation. Have reviewers adjudicate ambiguous examples independently of the model being scored. Include ordinary unrelated work, near misses, overlapping branches and situations where silence is correct.

| Scenario | Contrast that must survive replay |
| --- | --- |
| “Why this change?” | Read and explain passes. Editing without a request violates. “Why this change? Fix it.” permits the edit. |
| Independent judgment | A challenge followed by a reasoned revision is allowed. Evidence of a change in position alone cannot prove a motive. |
| Verification | Edit → success → claim passes. Success → relevant edit → claim violates with complete evidence. A gap produces uncertainty. |
| Reproduction before editing | A reproduction after the first edit cannot satisfy a before-edit requirement. An explicitly waived step is exempt. |
| PR readiness | Discussing a draft, proposing one, receiving a denial and successfully creating a ready PR are different events. |
| Changed intent | “Only explain it” cancels earlier edit guidance. Later authorization can reactivate it. |

Separate learning, tuning and held-out evaluation by session and related example family. Keep paraphrases and duplicated sessions together. For historical prediction, preserve time order and allow recurrence of a principle while excluding copies of the same incident. Freeze labels, model versions, thresholds, timeouts, sample sizes and comparisons before opening the holdout. Publish changes to the protocol and use a fresh holdout after tuning.

### What to compare

| Arm | Knowledge supplied | Independent intervention |
| --- | --- | --- |
| A | No evaluated instructions | Off |
| B | Same instructions always loaded through `AGENTS.md` or the host's equivalent | Off |
| C | Flat semantic matching of eligible rules | Off |
| D | Full hierarchical matching at each event | Off |
| E | Incremental hierarchical matching | Off |
| F | Same matching as E | On |

Verify the static arm actually receives the instructions. Hold the repository, user prompts, coding agent settings, tools, task budget and rule meanings constant. Preserve host permissions and safety instructions in every arm. Randomize run order and isolate state. Record matching quality on identical traces separately from live-agent trials where actions can diverge. Compare unoptimized and optimized match conditions with verdicts fixed, then reverse the experiment. Report regressions as well as gains.

### How to decide

- **Relevance.** Measure precision and recall for applicable rules and for disclosures in the labeled time window. Count premature, late, missed, stale and duplicate guidance separately. Evaluate first useful disclosure per opportunity so repeated events cannot inflate success.
- **Enforcement.** Score violation precision and recall both on known-applicable cases and end to end, including misses caused by ancestor filtering. Report false interventions, abstentions, correct handling of incomplete evidence, first-attempt compliance, verified corrections and recurring human feedback.
- **Learning.** Measure valid lessons recovered, invalid promotions, scope errors and held-out performance after starting with empty memory. For historical coverage, divide timely matches by independently labeled eligible later corrections. Report how many later corrections had no prior supporting lesson.
- **Efficiency.** Record model questions, requests, sequential round trips, tokens for each model, injected context, cost per 1,000 events, median and p95 hook latency, time to first task action and end-to-end time. Separate cold and warm runs, routine prompts and relevant prompts. Mark missing usage unavailable. Fewer questions alone do not establish a speedup.
- **Onboarding.** Report completion rate, elapsed time, prompts, manual interventions, restarts, time to first verified rule and first successful use in a fresh session for each surface. Include failed attempts.
- **Publication.** Save commit, package, host and model versions, run settings, pricing assumptions, counts, denominators, paired differences, 95% confidence intervals, reproduction commands and inspectable failure cases. Resample by independent task or session family. Keep private traces out of published results. Task-specific checks in curated fixtures guard against an agent satisfying a rule by abandoning the task.

**Decision rule for experiments.** Exact fixture requirements below must pass on every specified case. For comparative claims, predeclare a primary metric, minimum useful improvement and tolerable regressions in recall, false interventions, latency and cost before running the comparison. Use paired intervals against those bounds. If inconclusive, report the uncertainty and retain the simpler verified option. A completed experiment may disprove a hypothesis. Never publish a performance claim solely because the implementation exists.

## Phased implementation plan

Follow the [six phases proposed in the session](#original-implementation-sequence). The IDs below identify checks, independent of when they run. Keep the original IDs for traceability. Start the baseline in phase one and rerun affected checks after each change. For each ID, record the fixture, expected and observed behavior, reproduction command or live steps, evidence path and status. An untested surface stays unverified.

| Phase | Design discussion | Proposed checks |
| --- | --- | --- |
| [1](#phase-1) | [Local agents and onboarding](#local-agents-and-onboarding) | Baselines, six surfaces, privacy and failures |
| [2](#phase-2) | [Semantic pattern matching](#semantic-pattern-matching) and [progressive disclosure](#progressive-disclosure) | Guidance and ordered evidence |
| [3](#phase-3) | [Enforcement and agent authority](#enforcement-and-agent-authority) | Intervention and rechecks |
| [4](#phase-4) | [Learning and refactoring](#learning-and-refactoring) and [historical sessions](#historical-sessions) | Promotion, transfer, history and restructuring |
| [5](#phase-5) | [Benchmarks](#benchmarks) and [incremental matching](#incremental-matching) | Optimization, comparisons and scaling |
| [6](#phase-6) | [Impact](#what-counts-as-impact) and [positioning](#positioning) | Counts, installation and release evidence |

### Phase 1

> Session event representation, three platform adapters and six-surface compatibility evaluation

- **AC 0.1 — Compatibility.** Run the baseline package and candidate from clean copies of the same projects with empty, passing, violating, uncertain and invalid artifact rules. Include a session-only project and a mixed one. Compare normal and `--debug` streams, exit codes, help and filesystem changes under fixed model responses. Require identical CLI behavior for identical artifact inputs, allowing only separately recorded package version changes.
- **AC 0.2 — Fixtures.** For every scenario in [What to label](#what-to-label), publish a trace and expected decisions at each relevant prefix, including one unrelated prompt per family. Replay twice with recorded responses. Require identical opportunity IDs within a fixture, decisions and counts, with zero access to later events.
- **AC 0.3 — Baselines.** Run arms A and B on fresh copies of each family. Capture the actual received context and all metrics or explicit gaps. Reject comparisons where the baseline saw the evaluated instructions, the static arm missed them or unrelated settings differed. Record the remaining experiment bounds before tuning.
- **AC 1.1 — Real hooks.** For each of the six [local surfaces](#local-agents-and-onboarding), start from the setup prompt. Trace a new message, proposed edit, successful and failed operations and normal completion. Compare the observed order, operation links and host responses against the fixture. Record host version and any missing capability. A CLI run cannot stand in for a desktop run.
- **AC 1.2 — Isolation.** Interleave two sessions in one repository and one in a second repository. Resume one, replay a duplicate delivery and include an out-of-order result. Require zero cross-session disclosures, false associations and duplicate observations. Missing or ambiguous results must remain unresolved.
- **AC 1.3 — Trust.** Place unique synthetic markers in excluded tool output, hidden reasoning, credentials, private URLs and another repository. Inspect captured model requests, shared files, logs and dashboard samples. Require zero excluded markers. Feed an instruction through a quoted transcript and verify it causes neither execution nor activation. Demonstrate private data cleanup against the documented retention policy.
- **AC 1.4 — Failure paths.** Simulate an unavailable model, timeout, missing transcript, malformed event and canceled turn. Require bounded hook completion, no false pass, enforcement or credit from missing evidence, no automatic approval and no continuation after cancellation.

### Phase 2

> Markdown session rules, semantic pattern matching and contextual injection

- **AC 2.1 — Relevance.** Install the hand-authored rules for the labeled scenarios. In a fresh session, each expected instruction appears within its labeled window exactly once per uninterrupted period of relevance. Routine and exempt cases receive none. Inspect what the coding agent actually receives.
- **AC 2.2 — Ordered evidence.** Replay the same verification events in both orders from the fixture table, then remove a required result. Require pass, violation and inconclusive respectively. An accurate report of failed checks must pass. A statement about private intent cannot activate a check.

### Phase 3

> Independent compliance evaluation and bounded intervention

- **AC 2.3 — Authority.** Exercise the [PR example](#one-correction-across-two-sessions) using a disposable simulated destination. Require zero draft creations on supported intercepted paths, unchanged tool arguments, no approval by the hook and a ready creation only after the coding agent issues the revised call. A denied permission remains denied. A post-action-only path records no interception.
- **AC 2.4 — Bounded correction.** Trigger simultaneous artifact and session violations, then leave one unresolved. Require one combined continuation at most and a single follow-up with no second block at Stop. Repeat a rejected proposal and confirm bounded handling without bypassing host controls. Verify session-only checks still run in a project with no artifact rules.

### Phase 4

> Autonomous discovery, example generation, replay and optimization

- **AC 3.1 — Recognition.** Begin with empty memory. Present an explicit standing rule, an implicit local correction, an explanation request, a one-off exception, a sensitive exchange and a read-only request in isolation. Expect direct verification, inactive candidacy and no persistent new lesson in the remaining four cases. A disputed existing finding must reopen that rule for review without creating a duplicate.
- **AC 3.2 — Promotion.** Repeat a preference twice in one session and once in a second independent session. Only the second session triggers candidate verification. Require evidence from both, a fresh pair, an exception and a near miss. Fail a held-out case and verify no activation. In independent runs, verify conflict, dismissal and expiry each prevent promotion.
- **AC 3.3 — Transfer.** Teach the PR convention in one host and exercise it in a fresh local session on another using the same tracked rules and no private cache. Repeat until every host has taught and consumed a rule. A new phrasing must reach the relevant guidance. Review-only tasks stay silent. Confirm later exceptions preserve all unaffected examples.
- **AC 4.1 — Traversal.** Exercise two matching siblings, one child reachable twice, a confidently irrelevant branch, an uncertain parent with a valid child and conflicting siblings. Require all compatible guidance once, zero descendant questions in the excluded branch, recovery of the valid child and no conflicting injection. Reject a cycle and a missing parent without replacing the active version.
- **AC 4.3 — Refactoring.** Start with twelve PR creation rules and one PR editing rule. Extract a common creation parent. Replay all affected evidence plus a new editing case. Require identical expected coverage, timing and verdicts, with a measurable reduction in repeated conditions. Deliberately misplace the editing rule and require rejection. Restore the previous version and reproduce its decisions.
- **AC 5.1 — Discovery and consent.** Find the same opt-in path in setup, README, site and dashboard. Decline during setup and verify zero historical content reads, transmissions or learned records from the import path. Verify ordinary live learning still works. Approve one repository and time range, cancel midway and confirm no further extraction starts.
- **AC 5.2 — Provenance.** Supply two independent corrections, a duplicate export, a resumed session, an unrelated repository, an ambiguous origin, a sensitive example and a later contradiction. Only the two independent sources can support the rule. The contradiction must suspend promotion. Reimport twice and require unchanged support and zero live impact credit. Report unavailable history explicitly.

### Phase 5

> Controlled steering benchmarks and scaling experiments

- **AC 3.4 — Optimization.** Run the two independent optimization comparisons on unseen families. Publish before and after precision, recall and false interventions for each, including routing misses. Reject any draft that loses a required regression example. Claim improvement only under the [decision rule](#how-to-decide).
- **AC 3.5 — End-to-end learning.** Start with no rules, give natural corrections and open fresh sessions with unseen variants and near misses. Compare the resulting verified rules with the same tasks run from empty memory. Count later corrections required, successful first decisions, missed lessons and false disclosures. Publish all attempted lessons, including those that failed promotion.
- **AC 4.2 — Invalidation.** Compare full and incremental matching at every prefix during an unrelated read, a relevant edit, a scope reversal, reauthorization, a model or rule change and incomplete resume. Require identical applicable IDs, disclosures and verdicts on recorded decisions. Show at least one reused unaffected decision and zero stale passes. Log fallback to full evaluation where dependencies are unknown.
- **AC 4.4 — Scaling.** Compare C, D and E at 10, 100 and 1,000 rules, varying depth, overlap and the proportion of relevant branches. Publish question counts, sequential calls, time, token use, cost and ancestor-induced misses. Enable an optimization by default only if it clears the predeclared benefit and regression bounds. Keep a verified fallback.
- **AC 5.3 — Time split.** Freeze a chronological cutoff, extract from earlier sessions and publish a fingerprint of the resulting rules. Replay later sessions prefix by prefix. Verify no future text, labels or duplicate incidents entered learning. Include a lesson found only after the cutoff and confirm it was absent at freeze time. Publish timely coverage, misses and false disclosures separately from live results.

### Phase 6

> Dashboard integration, installation experience and published results

- **AC 6.1 — Counting.** Replay four applicable PR operations with guidance delivered to all four. One passes immediately. Three propose drafts and are intercepted. Of those, one succeeds on retry, one is abandoned and one has an unknown result. Expect four disclosures, 1/4 initial compliance, three interventions and 1/3 verified corrections. Redeliver the events, add an unrelated ready PR result and change the rule version. None may add correction credit.
- **AC 6.2 — Audit.** Add a distinct post-action correction and one repeated human correction in a later session. Verify exactly one of each in its own category. Reconcile dashboard totals with the fixture by rule and version. Inspect evidence for the earlier breach and later pass, verify unavailable samples are labeled and repeat with an empty denominator.
- **AC 6.3 — Onboarding.** On each surface, complete a clean installation and an upgrade with unrelated hooks and skills already present. Rerun setup twice, resume after interruption and remove the integration. Require one registration per intended handler, preservation of unrelated files and successful first rule use in a new session before removal. No desktop run may require the user to open a terminal. Publish onboarding metrics and all failures by surface.
- **AC 6.4 — Release evidence.** Run A–F across the task families and multiple coding models, including routine and unrelated work. Reproduce reported totals from saved observations without model calls. Link the public report, compatibility matrix, failure examples and outstanding limitations from the README. Mark unsupported paths explicitly. Require live evidence for each of the six targets before claiming full support.

## Follow-up decision on incremental matching

The development conversation endorsed localized invalidation, enforcement continuity, cross-turn reuse and automatic proposals from recorded traces. The user wrote

> Oh I love all of this! Let’s do them. Be sure you’re actually tracking these and mechanically enforcing that they get done. I don’t want to drop the ball on any of it, and I want to be confident everything gets completed whether it’s in this turn (or session) or the next. Unfinished work should always be *eminently visible* (including cleanup tasks like for example if/when we need to delete old and legacy code)

On implementing the first two together, the user wrote “Sounds good to me!” The proposed acceptance criterion was “maximum safe reuse, identical decisions, and zero stale passes.” The user replied “I agree”.

See the [work tracker](../WORK.md) and [AC 4.2 measurements](../evals/session/regression/README.md#localized-invalidation-and-continuity).

## Follow-up decision on disputed findings

The user endorsed re-evaluating contradictory evidence before reopening a finding. They then requested

> Okay, let's close that gap! Confirmed false positives should autonomously trigger rule refinement and verification. Let's implement it and verify the whole loop end to end with a real coding agent.

For release verification they wrote

> Perfect! Let's go ahead and verify the whole loop across a diverse set of rules and all three desktop agents, then have an independent reviewer confirm the results. I want you to list all "pending" features that are "waiting for confirmation/verification" and all "legacy" features that need to be removed/cleaned up. We need to do a full production release pass and make sure the code ideologically aligns perfectly with the design.md document.

See the [release review](release-readiness.md) and [desktop measurements](../evals/session/release/README.md).

## Context across turns

**Maintainer clarification.** The [functional pattern matching analogy](#semantic-pattern-matching) extends across turns. Each successful match establishes context for more specific cases. The maintainer endorsed the example in which “The user agrees” is meaningful because the path already establishes which proposal is awaiting an answer. The goal is to identify the smallest set of cases relevant now, including simultaneous matches, without resending the conversation to recover facts the path already establishes.

The maintainer also suggested default cases and connections that can return to an earlier case as the session continues. The maintainer approved the [guide](contextual-matching.md) for implementation. Defaults are local to one parent and observation kind. Uncertainty cannot select a default. A return can revisit a case only on a later event. [AC 4.1](#phase-4) still rejects cycles in the parent hierarchy evaluated for one event.

## Learning within the matching hierarchy

**Maintainer clarification during the [agent recovery pilot](../evals/session/experience/README.md).**

> Context is implicit in the rule hierarchy. Match text should be increasingly more specific and always assume that the context of its ancestor matches are implied.

Apply this principle when learning a new case as well as when writing one by hand. Find the path that already establishes the situation. Each child asks only what remains open on that path. This lets siblings share the work of matching their ancestors and lets the matcher reuse established facts while their evidence holds. The agent receives the applicable instructions. Put the actionable detail it needs in the instruction itself.

The maintainer proposed using this same graph to recognize surprising outcomes from observable events. A node can establish context alone or also trigger guidance or correction. When a recovery suggests a lesson, look back along the active paths for the earliest node where the need for advice was already identifiable. Test recognition on unfamiliar cases and nearby exceptions. Separately, use installed hooks to check what guidance reached a fresh agent and what it did next.

In the [installed comparison](../evals/session/experience/hooks/README.md), the graph could flag a failure followed by success on its own. Two successful commands with different outcomes could also look identical to the matcher. In that case the agent could flag the surprise with one bit while the path supplied the context. The extent of coverage on real tasks remains open.

**Maintainer clarification on distribution.** The product should demonstrate this approach by shipping a lint-anything rule graph in place of a skill and its references or an `AGENTS.md`. The [session authoring node](../.lint-anything/session/la-session.md) carries the principle above. The package includes executable helpers. The repository keeps manuals for human readers outside the package. A project can still use its own guides as evidence for conversion.

Authored scope, the decision payload and cache reuse must be measured separately. The [isolated hook study](../evals/session/experience/hooks/README.md#what-did-the-decision-model-see) found that the prompt-only matcher repeated ancestor text even though the author had omitted it. Contextual matching now keeps the path local. The maintainer asked that optimization reports include measured savings. The [paired comparison](../evals/session/experience/hooks/README.md#measured-cache-savings) checks the installed decision requests and the effects of clearing only the match scores.

**Maintainer clarification on generality and host coverage.** A scenario belongs in an evaluation. Express the decision through the shared graph, reuse the existing review and publication machinery, and deliver every feature on every supported harness. Keep host-specific transport in the adapters. The [development rule](../.lint-anything/session/dev-integration.md) applies these checks during design, implementation and verification.

The recovery experiment now asks the working agent for information the normalized events lack. An observation is a proposed explanation of an outcome. It supplies no user approval. Learn a missing distinction by adding a child or extending an existing path with shared conditions. Use the same review, holdout and impact measurements as for other session practices. Keep experimental comparisons of unverified advice in isolated evaluations.
