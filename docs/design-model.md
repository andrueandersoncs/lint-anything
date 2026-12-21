# Institutional memory and session linting

> The session itself becomes a lintable artifact.

**Learning, progressive disclosure, and enforcement all use the same recursive matching process.** The hierarchy of Markdown rules they share is the repository’s institutional memory.

## How a match leads to another match

> Every level asks a question about observable session state.

A decision model tests a rule’s condition against the available evidence. A match can trigger a [permitted consequence](design.md#enforcement-and-agent-authority) and lead to more specific questions. Each child is itself a rule, so the same operation applies at every depth. Several branches can match at once.

In the [design’s example](design.md#one-correction-across-two-sessions), an agent opens a draft pull request. The maintainer says, “Always open PRs ready for review.” In a later session, the maintainer asks a different agent to open a PR.

| Use | Parent question | Child question | What a match enables |
|---|---|---|---|
| [Learning](design.md#learning-detector--december-19-2026) | Is the maintainer correcting the agent? | Does the correction express a standing convention? | Ask the agent to draft and verify a rule. |
| [Progressive disclosure](design.md#progressive-disclosure) | Is the agent working with Git? | Is the agent creating a PR? | Tell the agent to open PRs ready for review. |
| [Enforcement](design.md#enforcement-and-agent-authority) | Is the agent creating a PR? | Is it about to submit a draft? | Intercept the attempt where supported and explain the rule. |

**Learning changes what can match next time.** Once the proposed rule passes verification, it joins the hierarchy. Its pattern identifies PR creation, its instruction states the convention, and its criteria define a violation.

**The child question for disclosure becomes the parent question for enforcement.** A request to create a PR makes the instruction useful immediately. A deeper match on a proposed draft makes intervention appropriate. The coding agent decides how to correct the proposal.

> **Hierarchical matching is the mechanism. Progressive disclosure is the resulting behavior.**

[Incremental matching](design.md#incremental-matching) preserves the PR creation match while the agent reads the diff. When the proposed action arrives, the system can evaluate the deeper question without repeating the instruction.

**Context across turns.** Suppose the agent asks whether to open that PR. The next case can simply say “The user agrees.” The path supplies the subject of the agreement. [Contextual pattern matching](contextual-matching.md) explains how the same answer can mean something different on another path.

## One mechanism, two independent tests

> 1. **Does this pattern match the current situation?**
> 2. **Does the agent's behavior violate the rule?**

[Applicability and violation detection](design.md#semantic-pattern-matching) need separate tests. A rule can catch every proposed draft yet interrupt someone who only wants to know how drafts work. Before activation, the system [replays contrasting examples](design.md#learning-from-feedback) to check both decisions.

The [same hierarchy](design.md#principles) can also lead to a check on a repository file or an ordered sequence of session events. [Event order matters](design.md#evidence-and-observability). A test that passed before the last edit cannot verify that edit.

## Learning can refine its own rules

> I'd express the learning detector itself as an ordinary recursive rule hierarchy, with a small set of additional runtime-defined consequences.

Suppose the maintainer makes a one-time exception for a draft PR and the system mistakes it for a standing convention. Feedback about that mistake can [refine the learning rule itself](design.md#learning-detector--december-19-2026). The revised rule must distinguish exceptions from durable instructions on unseen examples. The runtime still defines the available consequences. Learned rules cannot grant permissions or override explicit human instructions.

> The repository learns **how to organize what it has learned**.

If a dozen rules ask whether the agent is creating a PR, the system can ask once and group them beneath that shared question. The revised hierarchy must [pass every affected rule’s existing examples](design.md#learning-from-feedback).

## What counts as impact?

> **Did the agent comply with the repository's learned expectations?**

After an intervention, the same branch can ask one more question. Did the host confirm that the agent opened the requested PR ready for review? That confirmation establishes a **verified correction**. A revised proposal alone leaves the result unknown.

A ready PR on the first attempt shows **compliance**. It cannot tell us whether guidance changed the agent’s behavior. Across sessions, [recurrence](design.md#one-measurement-system) measures how often the maintainer has to repeat the lesson.

To [test whether the lesson transfers](design.md#benchmarks), compare fresh sessions with and without the learned rule. Do agents open more requested PRs ready for review while leaving discussions of drafts uninterrupted?

*Blockquotes reproduce Codex’s words from the [design record](design.md) verbatim.*
