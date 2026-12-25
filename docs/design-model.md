# Institutional memory and session linting

> The session itself becomes a lintable artifact.

**Learning, progressive disclosure, and enforcement all use the same recursive matching process.** The hierarchy of Markdown rules they share is the repository’s institutional memory.

## How a match leads to another match

> Every level asks a question about observable session state.

Treat the session as a value in a [functional pattern match](design.md#functional-pattern-matching). Start with broad cases. **Each child assumes what its path established and tests one more observable fact.** A match can send guidance, open its children, or do both. Several branches can match at once, and a shared child can qualify through any complete incoming path.

In the [design’s example](design.md#one-correction-across-two-sessions), an agent opens a draft pull request. The maintainer says, “Always open PRs ready for review.” In a later session, the maintainer asks a different agent to open a PR.

| Use | Parent case | Next distinction | What a match enables |
|---|---|---|---|
| [Learning](design.md#learning-detector--december-19-2026) | The maintainer corrects the agent. | The correction states a standing convention. | Ask the agent to draft and verify a rule. |
| [Progressive disclosure](design.md#progressive-disclosure) | The request involves a pull request. | The requested action is creation. | Tell the agent to open PRs ready for review. |
| [Enforcement](design.md#enforcement-and-agent-authority) | The proposed action creates a PR. | The proposal specifies draft mode. | Intercept the attempt where supported and explain the rule. |

**Learning changes what can match next time.** Once the proposed rule passes verification, it joins the hierarchy. Its pattern identifies PR creation, its instruction states the convention, and its criteria define a violation.

**A request and a proposed action are separate observations.** The request makes the instruction useful immediately. A later tool call can show that the agent is about to submit a draft. The coding agent decides how to correct the proposal.

> **Hierarchical matching is the mechanism. Progressive disclosure is the resulting behavior.**

[Incremental matching](design.md#incremental-matching) preserves the PR creation match while the agent reads the diff. When the proposed action arrives, the system can evaluate the deeper question without repeating the instruction.

**Context across turns.** Suppose the agent asks whether to open that PR. The graph can match and retain that question when it appears. On a linked reply the child can simply say “The user agrees.” The path supplies the subject of the agreement. For a Codex reply of “Yes”, the [session matcher](../session/scenario.ts) and [Gemini adapter](../src/decision-model.ts) generated this single-question request body offline.

```json
{
  "model": "gemini-decision-2",
  "input": "{\"hook_event_name\":\"UserPromptSubmit\",\"prompt\":\"Yes\"}",
  "questions": {
    "i00": {
      "type": "noul",
      "instructions": "Does the input imply the following scenario: The user agrees?"
    }
  }
}
```

The adapter can batch several questions about the current event. The earlier proposal stays in the graph. [Contextual pattern matching](contextual-matching.md) explains which path a reply can continue.

## One mechanism, two independent tests

> 1. **Does this pattern match the current situation?**
> 2. **Does the agent's behavior violate the rule?**

[Applicability and violation detection](design.md#semantic-pattern-matching) need separate tests. A rule can catch every proposed draft yet interrupt someone who only wants to know how drafts work. Before activation, the system [replays contrasting examples](design.md#learning-from-feedback) to check both decisions.

The [same hierarchy](design.md#principles) can also lead to a check on a repository file or an ordered sequence of session events. [Event order matters](design.md#evidence-and-observability). A test that passed before the last edit cannot verify that edit. When the verdict must compare two values, such as the requested rule ID and the path the agent returned, [`compare: true`](../README.md#incremental-matching) supplies the event establishing the obligation alongside the current event. It changes the verdict input only.

## Learning can refine its own rules

> I'd express the learning detector itself as an ordinary recursive rule hierarchy, with a small set of additional runtime-defined consequences.

Suppose the maintainer makes a one-time exception for a draft PR and the system mistakes it for a standing convention. Feedback about that mistake can [refine the learning rule itself](design.md#learning-detector--december-19-2026). The revised rule must distinguish exceptions from durable instructions on unseen examples. The runtime still defines the available consequences. Learned rules cannot grant permissions or override explicit human instructions.

> The repository learns **how to organize what it has learned**.

If a dozen rules ask whether the agent is creating a PR, a revision can group them beneath a shared question. The [review helper](manual/session.md#check-the-matching-graph) replays labeled examples across each client’s event format. An instruction delivered without an independent expectation needs [a judgment](manual/session.md#grade-additional-guidance) before publication. The agent can then repair the graph and verify the revision on fresh examples.

## What counts as impact?

> **Did the agent comply with the repository's learned expectations?**

After an intervention, did the host confirm that the agent opened the requested PR ready for review? A **verified correction** requires a passing retry for the same case and rule version, linked to a successful result. For example, a shell command opening a different head branch cannot resolve the original blocked draft. A revised proposal alone leaves the result unknown. [Guidance and enforcement](../README.md#guidance-and-enforcement)

A ready PR on the first attempt shows **compliance**. It cannot tell us whether guidance changed the agent’s behavior. Across sessions, [recurrence](design.md#one-measurement-system) measures how often the maintainer has to repeat the lesson.

To [test whether the lesson transfers](design.md#benchmarks), compare fresh sessions with and without the learned rule. Do agents open more requested PRs ready for review while leaving discussions of drafts uninterrupted?

*Blockquotes reproduce Codex’s words from the [design record](design.md) verbatim.*
