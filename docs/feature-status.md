# What you can rely on today

These are the limits of the workflows in the current repository. The [release checklist](release-readiness.md) lists the evidence still needed for broader claims. See [setup](../README.md#install-the-agent-hooks) and [what automatic learning sends and saves](../README.md#what-automatic-learning-sends-and-saves) before enabling hooks.

## Which instructions apply to my installation?

Run `bun node_modules/@andrueandersoncs/lint-anything/dist/cli.js --version` from your project root. The session graph and review workflow below describe the 0.14.0 code. If you use 0.13.0, follow the [upgrade instructions](../README.md#upgrading-from-0130) before adding `context` to your rules. A hook that cannot load the graph can miss every session instruction.

## Can the agent learn without a correction?

[Recovery discovery](../README.md#learning-from-an-agent-recovery) can start without a correction. A change of approach can invite the working agent to propose a scoped practice. Two independent observations, scope checks and fresh replay can qualify it for activation as a normal rule. [Installed checks](../evals/session/experience/README.md) distinguish native delivery, model judgments and scripted verification. In [two trials of six unscripted Codex tasks each](../evals/session/experience/README.md#can-a-working-agent-complete-the-loop), five agents in each trial supported one proposal. Verification kept both inactive. In a [later live Codex CLI trial](../evals/session/experience/verdicts.md#autonomous-promotion-and-transfer), two independent observations led to automatic refinement and activation. On the same fresh task, the guided agent used one exporter call and the stock agent used two. Both succeeded with four shell commands. Other trials failed to promote or transfer. General improvements in task success or cost need independent trials.

## Can the agent fix a rule that flags valid code?

Yes, for an eligible text finding raised by an end-of-turn hook. Suppose a rule allows three retries but flags a file containing exactly three. The agent can quote that item. lint-anything checks the quote and asks the model to reconsider the whole item. If the model confirms the mistake and you allow maintenance, the agent can refine the existing rule. The original file must pass and excessive retries must still fail. An unsuccessful review leaves the original rule active.

A unique stable ID can identify a text item without line numbers. The revision must preserve other selected text verdicts. An ordinary CLI scan cannot start this process by itself. If the item changed, the agent needs fresh evidence. In [three desktop trials](../evals/session/release/README.md), the initial errors were deliberately supplied. The trials show how the agents recovered. They don't predict how often real findings will be wrong. [Dispute instructions](../README.md#when-the-agent-disagrees-with-a-finding)

## Can I remove my instruction files?

Keep them while converting. Ask your agent to [convert a named instruction source](../README.md#convert-instructions-into-session-rules). Review a practice in a separate checkout without the original instructions. Check both the task that needs it and a similar task that should receive no reminder. The converter leaves your files in place. This project distributes its instructions as a session graph.

## When should guidance appear?

A request to create a pull request can activate creation guidance. A question about how pull requests work should stay quiet. A later operation can make another rule relevant. The host must expose that event and provide a way to deliver guidance.

If a reminder seems missing, [enable capture](../README.md#decision-traces) before reproducing the problem. In **Decision traces → Advanced → Conversations**, open the decision for the relevant event. Inspect the matching path, then **Hook response**. An unmatched parent can prevent a child from being evaluated. A matching instruction can also miss delivery if the combined guidance exceeds 16,000 characters. The response tells you what the hook sent. Only the host or agent can confirm receipt. [Guidance and enforcement](../README.md#guidance-and-enforcement)

## What does verification catch?

Suppose you say “Fix both billing defects.” A reminder to implement and verify the repairs belongs here. A separate reminder to delete obsolete wrappers needs its own reason. [Coverage review](manual/session.md#grade-additional-guidance) collects extra instructions whose relevance no example has established. An independent reviewer, including another agent, can judge each one against the request and project requirements. Unresolved judgments block publication.

Review checks the labeled examples using the event formats of Codex, Claude Code and Antigravity. A required prompt instruction missing on even one client can block activation. [Recorded results](../evals/session/graph-accuracy.md) cover those examples. If an instruction never appeared and nobody labeled it as required, review can still miss the omission. Add a positive example for that case.

## What if the agent learns the wrong lesson or misses one?

Point it out on the next turn. Explain which practice should apply and when. For example, “Skip the second review for this typo only” should leave the standing review rule intact. The agent can propose changes to the learning conditions. A correction alone does not activate those changes. [Learning during a session](../README.md#learning-during-a-session) · [Measured misses and unwanted suggestions](../evals/session/discovery/README.md)

## Will another agent use what this one learned?

Verified rules travel with your project when you share the tracked rules. The receiving agent needs working hooks. An inactive proposal cannot guide the second agent. Repeating an inferred preference twice in one conversation counts as one source. Check the candidate status and examples before expecting transfer. [Promotion](../README.md#how-does-a-candidate-rule-become-active) · [Cross-agent trial](../evals/session/transfer-native.md)

## Can lint-anything reorganize my rules?

The agent can propose sharing a condition or consolidating duplicate instructions. Creating and editing pull requests might share context but have different obligations. Check examples for both operations before accepting any change. Session startup samples saved examples. A [full audit](manual/session.md#check-the-matching-graph) checks the graph and can identify affected examples and possible repairs. A dashboard replay leaves active rules alone. [Rule maintenance](../README.md#how-this-project-uses-its-own-rules) · [Replay](../README.md#decision-traces)

## How much does it save?

**Decision traces → Advanced → Diagnostics → Cache effectiveness** shows how often matching reused a score. A single request can contain many questions, so ten reused scores need not save ten requests. Check the estimate of requests avoided alongside the reported input tokens under **Decision model usage**. These figures cover captured events. The [cache comparison](../evals/session/regression/README.md#cache-effectiveness) measures one workload. Input-cost estimates exclude the coding agent and account-specific pricing. A delivered instruction alone cannot establish a prevented mistake.

## Why can a check be inconclusive?

The host might report that a tool finished without saying whether it succeeded. In that case lint-anything can still inspect the selected files. A rule that needs proof that tests passed must wait for evidence. If the operation has no completion at all, scoped file checks also wait. A missing human prompt can leave only unscoped file checks available, as happened with the Codex desktop connector. Use a human-submitted local prompt to exercise session matching. [Host support and limits](../evals/session/hosts.md)
