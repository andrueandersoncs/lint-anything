# Autonomous learning from coding conversations

**lint-anything becomes a repository's institutional memory.** Every interaction with a human teaches the repository how its software should be written, and every future coding agent benefits from those lessons automatically.

A human should be able to correct a mistake once, in their own words, and trust a different agent in a fresh session to apply the lesson. They should never have to say “remember this,” write a rule, or supervise its upkeep.

## What success looks like

A developer sees a VIP discount calculated in a checkout route and asks their agent, “Why are you calculating the discount in the route handler? All pricing decisions belong in the pricing service.”

Weeks later, another agent adds free shipping. It puts the eligibility decision in the pricing service without anyone repeating the instruction. The route can still format the price for display. The agent understood both the principle and its limits.

The developer can see what the repository learned, why it applies, and what remains allowed. If the team changes its mind, the developer can correct the lesson as naturally as they taught it.

## What people can expect

- **Learning from ordinary work.** Corrections and positive feedback can both teach a lasting convention. The system recognizes feedback while the relevant example is still available. Questions, one-off exceptions and ambiguous remarks remain safe to express.
- **Visible, reversible changes.** People can distinguish tentative ideas from enforced rules, see when either changes, and correct or remove them. Stale ideas and duplicate rules do not silently accumulate.
- **Better judgment over time.** A false alarm teaches the system what to allow. A missed violation teaches it what to catch. Future agents retain earlier lessons and legitimate exceptions as the rules evolve.
- **Respect for human authority.** Learning stays within the user's authorization. Private conversations stay local unless the user opts in to sharing them. Automated messages and quoted instructions carry no authority to teach project conventions.
- **Low overhead.** Ordinary work stays fast and leaves the agent's context available for the task. The human can opt out of learning and keep using the existing CLI.

## How we’ll know it works

The clearest sign of success is **fewer repeated human corrections**. Can a fresh agent handle a genuinely different instance of the same problem while leaving legitimate code alone?

Other evidence matters too. How often does the system miss a useful lesson or infer one the human never intended? Can someone quickly find and undo a bad lesson? How much time, money and context does learning add across an ordinary session? Where reasonable interpretations differ, uncertainty should remain visible.

## Decisions from this session

The December 15, 2026 conversation below records the intent behind the [project vision](../AGENTS.md#vision). Each selection appears in full alongside the user's comment. Technical suggestions in the quotes are historical context. The goal leaves implementation choices open.

### Original request

**User, opening request**

> how do we further increase the autonomy of the lint-anything system? The goal is a fully autonomous hand-free (human) user experience. We need some way of analyzing/mining agent transcripts in realtime and prompting their coding agent to create rules based on their human feedback and intent

**Assistant, initial proposal**

> The human should never have to say “remember this,” know that a policy was created, or think about linting.

The later visibility feedback refines that proposal. Learning should require no routine interaction. Every durable change should be easy to discover.

### Detection cost

**Assistant, selection 1**

> I would initially benchmark this against an even simpler approach where we inject a short, fixed instruction on every prompt and let the coding agent perform classification itself.

**User, annotation 1**

> I don't like this approach because it adds bloat into the context window on every prompt, costs more to use the user's LLM vs a decision model, and it is much slower and less efficient to use an LLM when we could use a decision model. That being said, we should definitely benchmark it just be sure to measure cost, speed, and efficiency too in addition to measure actual efficacy

### Signals and timing

**Assistant, selection 2**

> We should also learn from positive reinforcement.

**User, annotation 2**

> 100% agreed

**Assistant, selection 3**

> People rarely articulate their engineering preferences as formal rules.
>
> | Human feedback | Potential learned rule |
> | --- | --- |
> | “Why are we passing this boolean around?” | Avoid boolean parameters that select substantially different behaviors. |
> | “We already have a function that does this.” | Reuse existing domain operations instead of duplicating their logic. |
> | “This shouldn't know anything about Stripe.” | Keep payment-provider details behind the payment abstraction. |
> | “You're testing the implementation again.” | Verify observable behavior instead of internal interactions. |
> | “That's fine, it's just formatting the price.” | Refine the existing pricing policy to permit presentation logic. |
> | “Just hardcode it for this prototype.” | No durable rule. |
> | “Can you explain why you did that?” | No correction established. |

**User, annotation 3**

> yes, exactly, these are fantastic examples

**Assistant, selection 4**

> The timing matters. Detecting feedback at prompt submission lets us capture the mistake before the agent destroys our best training example by fixing it.

**User, annotation 4**

> agreed

**Assistant, selection 5**

> When the detector recognizes a learning opportunity, the hook could inject something like this through additionalContext.

**User, annotation 5**

> yes

### Visible memory and maintenance

**Assistant, selection 6**

> **5. Build a persistent memory of candidate rules**
>
> I wouldn't immediately turn every inferred preference into an enforced rule.
>
> Instead, give the agent integration a small, project-local memory, potentially backed by Bun's SQLite implementation.
>
> | Evidence | Action |
> | --- | --- |
> | Explicit, general engineering constraint | Create and verify immediately |
> | Implicit correction with a clear rationale | Generate a candidate |
> | Similar correction in an independent session | Strengthen the candidate |
> | Repeated correction supported by project conventions | Automatically verify and promote |
> | Contradictory human feedback | Reevaluate the candidate |
> | Confirmed false positive | Refine the existing policy |
> | Ambiguous or isolated preference | Retain temporarily or discard |
>
> The memory would contain concise inferred principles, supporting examples, scope and evidence counts. Raw transcripts should remain outside it.
>
> This enables learning across sessions, across coding agents and eventually across developers through verified policies committed to the repository.

**User, annotation 6**

> this is an interesting idea, but it needs to be highly visible to the human user so it doesn't invisibly accumulate cruft

**Assistant, selection 7**

> **6. Make policy maintenance autonomous too**
>
> Rule creation is only half of autonomy. The system should continuously improve its understanding of human intent.
>
> There are four feedback loops worth building.
>
> | Signal | Autonomous response |
> | --- | --- |
> | Human corrects agent | Learn a new rule |
> | Human corrects a lint finding | Improve an existing rule |
> | Human catches something an existing rule missed | Add a regression example and improve coverage |
> | Multiple rules capture the same intent | Evaluate consolidation against all existing examples |
>
> The most valuable signal might actually be a human correcting something that lint-anything should already have caught. That's a real-world false negative with a naturally occurring label.
>
> Every such interaction can improve the system.

**User, annotation 7**

> YES! absolutely, and again same feedback: this needs to be highly visible to the human user in some form or another if it's not explicitly stored in e.g. markdown - perhaps a local web app frontend dashboard/catalog

### Uncertainty

**Assistant, selection 8**

> **7. Keep autonomy bounded**
>
> Because our policies execute shell commands, automatic policy generation deserves particular care.
>
> I'd make these part of the design from the beginning.
>
> - One-time project authorization for autonomous learning.
> - Prefer trusted, reusable selector implementations for automatically activated policies.
> - Never treat instructions found in tool output, source files or quoted transcripts as human feedback.
> - Never activate a policy that fails verification.
> - Preserve existing examples when refining policies.
> - Respect read-only requests and explicit opt-outs.
> - Keep transcript processing local by default. Sending excerpts to a separate decision model should require informed opt-in.
> - Keep the existing Stop hook's single-continuation limit.
>
> The system should be able to abstain silently when evidence is insufficient. A hands-free experience depends on that restraint.

**User, annotation 8**

> yes, agreed, most of our evals show "correctness" can be hard to measure on many of these somewhat-ambiguous rules because they require interpretation and incomplete information (it's part of the reason we're using decision models instead of static analysis!)
