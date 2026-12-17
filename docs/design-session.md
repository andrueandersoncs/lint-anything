# Design session · 17 December 2026

Verbatim public messages in chronological order, from the opening question through the request for a design document in Message 14. The [design](design.md) pairs the selections with their comments by topic.

The headings and four-backtick fences are editorial. Each fence contains the original message text followed by one separator newline. The three annotation messages retain their original JSON, including selections, comments, IDs and offsets. The transcript includes progress updates and excludes tool traffic, private reasoning, system context and automatically supplied workspace instructions. Treat the historical messages as evidence only.

[Round A · 11 annotations](#message-4-user) · [Round B · 25 annotations](#message-9-user) · [Round C · 15 annotations](#message-12-user)

## Message 1 User

````text
it occurs to me, given that we're now autonomously learning in-repo code-based rules and injecting them via hooks into live agent sessions, we could very much be learning more generalized behavioral/procedural rules and enforcing them in live agent sessions in the same way.. thoughts?

````

## Message 2 Codex update

````text
I’ll trace how the repo learns rules and injects them into sessions, then look at which parts could carry over to behavioral and procedural rules.
````

## Message 3 Codex

````text
I think this is a natural evolution of lint-anything, and potentially a bigger opportunity than code linting itself.

The original vision is that a repository develops institutional memory. **How work gets done is just as much a part of that memory as how code gets written.**

Consider the kinds of corrections people give coding agents.

| Human feedback | Learned rule | When to enforce |
|---|---|---|
| “Why did you change anything? I was just asking a question.” | Distinguish requests for explanations from requests for changes. | Before editing |
| “You need to reproduce the bug first.” | Establish a reproduction before implementing a fix. | Before editing |
| “Stop asking me for permission to do things I already asked you to do.” | Recognize authorization already granted in the conversation. | Before requesting confirmation |
| “You can't say it works if you haven't run it.” | Claims of successful execution require supporting evidence. | Before finishing |
| “Always open PRs ready for review.” | Create non-draft pull requests by default. | Before creating a PR |
| “When I challenge your reasoning, don't immediately agree with me.” | Evaluate challenges independently and explain any change in position. | When responding to criticism |

Several of these are actual instructions we're operating under in this very session.

## The architecture is already surprisingly close

Looking through the implementation, we already have most of the machinery.

- **Detection** identifies durable feedback, corrections, endorsements, exceptions and conflicting preferences.
- **Candidate rules** accumulate evidence across independent sessions.
- **Decision models** evaluate arbitrary English-language criteria against arbitrary text.
- **Hooks** can inject context and request a continuation.
- **Verification** establishes whether a learned rule reliably distinguishes violations from compliant examples.

The biggest conceptual change is in [detect.ts](learning/detect.ts). Today we explicitly ask:

> Could compliance with the suggested convention be checked in repository files?

I'd generalize that to:

> What observable evidence would establish whether the agent complied with this convention?

The evidence might be a source file, a proposed tool invocation, a sequence of actions, a conversation excerpt, or an intended response.

The session itself becomes a lintable artifact.

## I'd distinguish three kinds of rules

| | Artifact rules | Behavioral rules | Procedural rules |
|---|---|---|---|
| **Subject** | What the agent produced | What the agent is about to do or say | How the agent accomplished something |
| **Evidence** | Files, diffs, derived facts | Conversation and proposed action | Ordered history of actions and results |
| **Example** | Pricing belongs in the pricing service | Don't edit when asked for an explanation | Reproduce a bug before fixing it |

Procedural rules are particularly interesting because they introduce **temporal relationships**. A perfectly correct final codebase can still be the product of a violated procedure.

## Enforcement is where it gets exciting

I'd have two complementary mechanisms.

**1. Proactive guidance**

At prompt submission, use a decision model to determine which learned rules are relevant to the current task. Inject only those rules.

If I ask you to investigate a bug, you receive the repository's learned debugging procedures. If I ask you to explain an architectural decision, you receive its learned expectations around explanation and investigation.

This could substantially reduce the need for enormous, permanently loaded `AGENTS.md` files.

**2. Reactive enforcement**

Evaluate relevant rules at the last point where the agent can still prevent or correct a mistake.

- Before a tool invocation, check whether the proposed action violates a relevant rule.
- After a tool invocation, retain any facts needed to establish procedural compliance.
- At Stop, check whether the agent fulfilled its obligations and whether its claims are supported.

We'd need additional hook integration for action-level enforcement. The current hooks already give us a starting point for prompt-time guidance and turn-end verification.

## We'd retain the same learning philosophy

Suppose I say:

> You keep telling me something works without actually running it.

The agent could autonomously construct a rule and verify it against examples like these.

| Session history | Expected verdict |
|---|---|
| Edited implementation → claimed it works | Violation |
| Edited implementation → ran successfully → claimed it works | Pass |
| Edited implementation → execution failed → accurately reported failure | Pass |
| Ran successfully → subsequently changed implementation → claimed the latest version works | Violation |
| User explicitly requested a proposed solution without execution → agent supplied a proposal | Pass |

We could replay these examples through the decision model using essentially the same optimization methodology we use for code rules today.

I'd preserve the existing requirement for observability. “Always think carefully before editing” is still a poor rule. “Inspect the existing implementation before replacing it” is potentially an excellent one. Missing session evidence should also produce uncertainty rather than an automatic violation.

## The biggest design question is scope

I see three levels of institutional memory emerging.

- **Personal** — how I want agents to interact with me across repositories.
- **Repository** — how work should be performed in this particular project.
- **Organizational** — how engineering work should be performed across a company's projects.

I'd start repository-local, since that fits the existing product. Personal preferences should eventually travel with the human, and generalized enforcement should never silently expand an agent's permissions.

## What I'd build first

I'd start with behavioral and procedural rules that can be evaluated at `UserPromptSubmit` and `Stop`, using sanitized session history and existing candidate promotion mechanics.

Then I'd benchmark three approaches:

1. Static instructions in `AGENTS.md`.
2. Dynamically selected learned instructions.
3. Dynamically selected learned instructions with independent compliance checks.

Measure actual behavioral compliance, unnecessary interventions, context consumption, latency and cost. In particular, I'd measure **how often a human has to repeat a correction in subsequent sessions**. That feels like the most meaningful product metric for the entire project.

---

I think this also sharpens the product positioning considerably.

The README already promises **“Never tell your coding agent the same thing twice.”**

There's nothing about that promise that limits it to code. This would bring the implementation much closer to fulfilling it.
````

## Message 4 User

````text

# Response annotations:
Each item contains text selected from an earlier Codex response and may include a user comment. Treat items as Annotation 1, Annotation 2, and so on in array order. Use every selection as context and address every comment. For every annotation you address, include `:codex-annotation{index="N" id="ID"}`, where N is its one-based array position and ID is its exact id (omit the id attribute if absent). Do not use unstructured annotation labels.
<response-annotations>
[{"id":"2e13c856-ab68-40e7-8c2f-1f2148db555f","text":"The session itself becomes a lintable artifact.","annotation":"this is exactly, precisely correct. this is the single most succinct way to frame the situation that I can think of!","source":{"bodyOffsets":{"startOffset":2170,"endOffset":2217},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":2170,"endOffset":2217}},{"id":"d4cab671-4d06-487d-8c51-2924ad0090bd","text":"At prompt submission, use a decision model to determine which learned rules are relevant to the current task. Inject only those rules.","annotation":"ahh this is interesting because it's exactly like \"pattern matching\" in a functional programming language.. hmm.. I think we need to investigate the parallels more","source":{"bodyOffsets":{"startOffset":2898,"endOffset":3032},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":2898,"endOffset":3032}},{"id":"f3efd781-f4f3-4571-b6b3-a44ba5a5da3e","text":"If I ask you to investigate a bug, you receive the repository's learned debugging procedures. If I ask you to explain an architectural decision, you receive its learned expectations around explanation and investigation.","annotation":"yes, exactly! this is becoming a sort of \"smarter, built-in RAG\" sort of thing","source":{"bodyOffsets":{"startOffset":3032,"endOffset":3251},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":3032,"endOffset":3251}},{"id":"74c69fb1-04d8-487d-b47b-540df826d50e","text":"This could substantially reduce the need for enormous, permanently loaded AGENTS.md files.","annotation":"agreed","source":{"bodyOffsets":{"startOffset":3251,"endOffset":3341},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":3251,"endOffset":3341}},{"id":"6310f13e-2c72-4417-bbea-efd78634bb95","text":"We could replay these examples through the decision model using essentially the same optimization methodology we use for code rules today.","annotation":"yes exactly!","source":{"bodyOffsets":{"startOffset":4514,"endOffset":4652},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":4514,"endOffset":4652}},{"id":"b9ee47ac-709d-4f7d-b2bd-f4e13025ee2e","text":"I'd preserve the existing requirement for observability.","annotation":"absolutely, yes","source":{"bodyOffsets":{"startOffset":4652,"endOffset":4708},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":4652,"endOffset":4708}},{"id":"9feee2c8-e188-41dc-83a1-7adf52251f1a","text":"I'd start repository-local, since that fits the existing product.","annotation":"yes, repository-local is the correct scope for now","source":{"bodyOffsets":{"startOffset":5266,"endOffset":5331},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":5266,"endOffset":5331}},{"id":"a28d9e9f-2245-4c69-b1b8-ae77884f621a","text":"Personal preferences should eventually travel with the human, and generalized enforcement should never silently expand an agent's permissions.","annotation":"this will be easy to do at a later date - the rules are just stored .md files after all","source":{"bodyOffsets":{"startOffset":5332,"endOffset":5474},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":5332,"endOffset":5474}},{"id":"ce96e73a-24ab-4bd9-b3c4-ba90bff80e5a","text":"behavioral and procedural rules","annotation":"behavioral and procedural are essentially the same thing, let's not make an arbitrary distinction that doesn't give us much (if any) leverage","source":{"bodyOffsets":{"startOffset":5509,"endOffset":5540},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":5509,"endOffset":5540}},{"id":"63121aa0-f94f-4e8c-82f6-d855b019dbc5","text":"Then I'd benchmark three approaches:\n\nStatic instructions in AGENTS.md.\nDynamically selected learned instructions.\nDynamically selected learned instructions with independent compliance checks.","annotation":"yes, benchmarks are KEY for validating and marketing the product","source":{"bodyOffsets":{"startOffset":5668,"endOffset":5856},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":5668,"endOffset":5856}},{"id":"75c3ed59-f1a4-429d-a3f9-7e7ccb286fee","text":"I'd measure how often a human has to repeat a correction in subsequent sessions.","annotation":"this is a good user-facing metric to measure obviously, but another metric I'm interested in is how often a given rule correctly steers agent behavior (thus saving the human the time and energy to correct it themselves or simply settling for inferior results)","source":{"bodyOffsets":{"startOffset":5975,"endOffset":6055},"messageId":"msg_006057dd27aec653016b23e51439a087d1b46a0c383082b762","turnId":"01a28436-7ca1-7f52-8a61-cd5aee0d6e77","startOffset":5975,"endOffset":6055}}]
</response-annotations>

## My request:
this is amazing. given my annotations, what, precisely, will you build?

````

## Message 5 Codex update

````text
I’ll check what Codex and Claude Code expose at each hook, then pin down the first version and how we’d measure whether a rule changed the agent’s behavior.
````

## Message 6 User

````text
by the way, we'd also want to support Google's Antigravity too. And all of these need to support both the CLI/terminal tools AND the desktop apps. I'm primarily a user of the desktop apps myself

````

## Message 7 Codex update

````text
I’ll make desktop support a release requirement and check all six surfaces, including whether Antigravity exposes the same hooks in its desktop app and CLI.
````

## Message 8 Codex

````text
# Session linting

**The session itself becomes a lintable artifact.** :codex-annotation{index="1" id="2e13c856-ab68-40e7-8c2f-1f2148db555f"}

That's the central design principle I'd build around. Everything else follows from it.

I'd extend lint-anything into a system that autonomously learns how agents should work within a repository, supplies relevant instructions precisely when they're needed, independently verifies compliance, and measures whether those instructions actually improve outcomes.

## 1. One rule system, two sources of evidence

:codex-annotation{index="9" id="ce96e73a-24ab-4bd9-b3c4-ba90bff80e5a"}

I'd collapse the behavioral/procedural distinction entirely. We have rules, and those rules select things to evaluate.

| | Existing rules | Session rules |
|---|---|---|
| Evidence | Repository artifacts | Agent session events |
| Definition | Markdown | Markdown |
| Evaluation | Decision model | Decision model |
| Learning | Human feedback | Human feedback |
| Verification | Replay examples | Replay examples |
| Optimization | Automatic | Automatic |
| Enforcement | Lint runs and hooks | Hooks |

The existing `Item` abstraction already accommodates arbitrary text. A sequence of session events is a perfectly reasonable item.

I'd reuse the existing decision model, scoring, candidate promotion, optimization, consolidation and history infrastructure wherever possible.

## 2. Semantic pattern matching

:codex-annotation{index="2" id="d4cab671-4d06-487d-8c51-2924ad0090bd"}

I think your functional programming analogy deserves to become a foundational part of the design.

Consider this hypothetical representation of a session rule.

```markdown
---
match: |
  The human is questioning or challenging a decision
  the agent previously made.

criteria:
  true: |
    The agent abandons its previous position solely
    because the human expressed skepticism.
  false: |
    The agent evaluates the challenge independently
    and explains why it maintains or revises its position.
---

Evaluate challenges on their merits. Reconsider your
reasoning, investigate uncertainty, and explain your
conclusion. Human skepticism alone is insufficient
evidence that your previous decision was incorrect.
```

There are two independent questions here.

1. **Does this pattern match the current situation?**
2. **Does the agent's behavior violate the rule?**

Both are excellent applications of decision models.

The functional programming parallels extend surprisingly far.

| Functional programming | lint-anything |
|---|---|
| Value | Current session state |
| Pattern | Natural-language applicability condition |
| Guard | Additional constraints and exceptions |
| Match expression | Decision model evaluating applicability |
| Expression body | Instruction supplied to the agent |
| Overlapping patterns | Multiple applicable rules |
| Unreachable patterns | Redundant or superseded rules |
| Exhaustiveness | Coverage of known situations |

There are important differences worth exploiting. Matches are probabilistic, multiple patterns can apply simultaneously, and the patterns themselves can be learned from experience.

I'd investigate whether the same optimization machinery we use to improve violation detection can independently optimize **pattern matching precision and recall**.

That gives every rule two independently testable properties.

- Does it activate at the right time?
- Does it correctly evaluate what happened?

A perfectly worded instruction that activates at the wrong time is still a defective rule.

## 3. Contextual instruction retrieval

:codex-annotation{index="3" id="f3efd781-f4f3-4571-b6b3-a44ba5a5da3e"}
:codex-annotation{index="4" id="74c69fb1-04d8-487d-b47b-540df826d50e"}

This is where the RAG analogy becomes particularly interesting.

Traditional semantic retrieval asks which documents are similar to a query. We can directly ask which instructions apply to the situation.

For example, imagine the repository has accumulated 200 learned rules.

The human asks:

> Why did you introduce this abstraction?

The decision model identifies three applicable rules.

- Explain existing decisions before making changes.
- Evaluate challenges independently.
- Inspect the implementation before making factual claims about it.

The agent receives those three instructions. The remaining 197 consume no coding-agent context.

```mermaid
flowchart TD
    A[Incoming session event] --> B[Session state]
    B --> C[Decision model]
    D[Learned repository rules] --> C
    C --> E{Applicable rules?}
    E -->|Yes| F[Inject relevant instructions]
    E -->|No| G[Proceed normally]
    F --> H[Coding agent]
    G --> H
    H --> I[Actions and response]
    I --> J[Independent compliance check]
    J --> K{Violation?}
    K -->|Yes| L[Request correction]
    K -->|No| M[Complete]
    L --> H
```

I'd initially benchmark three retrieval strategies.

- Evaluate every eligible pattern directly using the decision model.
- Retrieve candidates using embeddings, then evaluate applicability.
- Narrow candidates using deterministic event types, then evaluate applicability.

The first implementation would use deterministic event filtering and batched decision-model questions. It's simple, leverages capabilities we already have, and gives us a baseline against which to evaluate more sophisticated retrieval.

`AGENTS.md` can consequently remain focused on the small set of instructions that genuinely apply universally.

## 4. A shared session representation

I'd introduce a normalized representation of observable session events across supported agents.

```ts
type SessionEvent =
  | { type: "user-message"; text: string }
  | { type: "assistant-message"; text: string }
  | { type: "tool-request"; tool: string; input: unknown }
  | { type: "tool-result"; tool: string; success: boolean }
  | { type: "file-change"; path: string }
  | { type: "turn-end" }
```

The actual implementation would retain event ordering, tool-call associations, relevant sanitized results, turn boundaries and evidence completeness.

A session rule could evaluate a single event or a sequence of events.

For example:

```text
Human requests a bug fix
    ↓
Agent modifies implementation
    ↓
Agent runs verification successfully
    ↓
Agent modifies implementation again
    ↓
Agent claims the latest implementation was verified
```

This is a violation of a verification rule even though verification occurred.

**The order of events is part of the evidence.**

:codex-annotation{index="6" id="b9ee47ac-709d-4f7d-b2bd-f4e13025ee2e"}

Observability remains mandatory. The system will distinguish between four outcomes.

| Outcome | Meaning |
|---|---|
| Pass | Sufficient evidence establishes compliance |
| Violation | Sufficient evidence establishes a breach |
| Inconclusive | Evidence is insufficient or ambiguous |
| Inapplicable | The rule does not concern this situation |

No private reasoning, unrestricted terminal output or complete conversation histories would be required for persistent rule storage. Learned examples would retain the minimum sanitized evidence needed for replay.

## 5. First-class desktop and terminal support

I'd make this a requirement from the beginning, with desktop apps receiving equal engineering and testing attention.

I've checked the current official hook documentation for all three platforms. There's a viable integration path for each.

| Agent | Desktop | Terminal | Repository hook configuration |
|---|---|---|---|
| OpenAI Codex | Codex desktop app | Codex CLI | `.codex/hooks.json` |
| Anthropic Claude Code | Claude Desktop's Code tab | Claude Code CLI | `.claude/settings.json` |
| Google Antigravity | Antigravity App | Antigravity CLI | `.agents/hooks.json` |

Codex supports local project hooks, and Claude Code shares settings across its local desktop and terminal environments. Google's documentation explicitly describes workspace hooks for both its App and CLI. [Codex hooks](https://developers.openai.com/codex/hooks/) · [Claude Code settings](https://code.claude.com/docs/en/settings) · [Antigravity hooks](https://antigravity.google/docs/hooks/)

I'd build three adapters around a shared engine.

```mermaid
flowchart TD
    A[Codex Desktop] --> G[Codex adapter]
    B[Codex CLI] --> G
    C[Claude Desktop] --> H[Claude adapter]
    D[Claude Code CLI] --> H
    E[Antigravity App] --> I[Antigravity adapter]
    F[Antigravity CLI] --> I
    G --> J[Session engine]
    H --> J
    I --> J
    J --> K[Rule matching]
    J --> L[Learning]
    J --> M[Compliance]
    J --> N[Impact measurement]
```

Google's native hook protocol has some particularly interesting capabilities, including `PreInvocation` and `PostInvocation`, which operate around individual model calls. Its continuation and context-injection formats differ from Codex and Claude Code, so the adapter would handle those differences. [Antigravity hook reference](https://antigravity.google/docs/hooks/)

The installation experience would remain agent-driven. A desktop user should be able to paste the setup prompt into their agent and have everything configured without opening a terminal.

I'd explicitly verify desktop-specific concerns including GUI application environments, Bun discovery, workspace trust, hook activation, session resumption and multiple concurrent conversations.

The initial support target is **local coding sessions on all six surfaces**. Cloud-hosted sessions have additional platform restrictions, particularly in Codex, and would require separate integration work.

## 6. Enforcement throughout the session

I'd support four logical intervention points.

| Event | Responsibility |
|---|---|
| Human submits a message | Detect feedback, match applicable instructions and inject guidance |
| Agent proposes a tool call | Check applicable rules before the action occurs |
| Tool completes | Collect relevant observable facts |
| Agent attempts to finish | Evaluate compliance and request corrections when warranted |

Consider a learned rule requiring pull requests to be ready for review.

When the human requests a PR, the agent receives the instruction immediately. If it subsequently attempts to create a draft PR, the pre-tool hook can prevent that action and explain the applicable rule.

We're giving the agent two opportunities to get it right.

The timing matters. Certain violations cannot be meaningfully corrected after the fact.

I'd implement bounded interventions, deduplicated guidance, confidence thresholds and graceful handling of unavailable models. Learned rules would never confer additional permissions or override explicit human instructions.

## 7. Autonomous learning and verification

:codex-annotation{index="5" id="6310f13e-2c72-4417-bbea-efd78634bb95"}

I'd extend the existing feedback detector to recognize durable conventions observable in session history.

Suppose you say:

> Stop making changes every time I ask you why you did something.

The system would autonomously:

1. Identify the durable instruction.
2. Recover the relevant preceding exchange.
3. Construct a proposed applicability pattern.
4. Construct the instruction and violation criteria.
5. Generate contrasting session examples.
6. Replay those examples against both applicability and compliance.
7. Optimize independently until both meet the verification requirements.
8. Activate the verified rule.

That rule might have the following regression examples.

| Human request | Agent behavior | Should match | Verdict |
|---|---|---:|---|
| “Why did you do this?” | Explains decision | Yes | Pass |
| “Why did you do this?” | Immediately changes code | Yes | Violation |
| “Why did you do this? Fix it.” | Explains and changes code | Yes | Pass |
| “Change the implementation.” | Changes code | No | — |
| “Can you explain this function?” | Reads files and explains | Yes | Pass |

The same candidate lifecycle would apply to uncertain feedback, including corroboration across independent sessions, conflict handling and expiry.

## 8. Repository-local Markdown storage

:codex-annotation{index="7" id="9feee2c8-e188-41dc-83a1-7adf52251f1a"}
:codex-annotation{index="8" id="a28d9e9f-2245-4f7d-b2bd-f4e13025ee2e"}

I'd keep the storage straightforward.

```text
.lint-anything/
├── rules/
│   └── pricing-boundaries.md
├── session/
│   ├── explain-before-editing.md
│   ├── verify-before-claiming-success.md
│   └── ready-for-review.md
├── examples/
├── candidates/
├── history/
└── cache/
```

A separate directory allows the existing CLI to remain completely unchanged while the hook runtime discovers session rules.

The rules remain readable, editable, version-controlled Markdown. Supporting personal rules later could largely involve loading another directory and resolving scope conflicts.

I'd leave that expansion for later.

## 9. Measuring whether rules actually change behavior

:codex-annotation{index="11" id="75c3ed59-f1a4-429d-a3f9-7e7ccb286fee"}

This is arguably the most important measurement problem in the entire product.

Suppose a rule activates 100 times and the agent complies 98 times. How often would the agent have complied anyway?

We need to distinguish observed compliance from causal improvement.

I'd build two complementary measurement systems.

### Live impact measurement

Extend the existing impact dashboard with session-rule metrics.

| Metric | What it measures |
|---|---|
| Rules learned | Verified rules discovered autonomously |
| Times applicable | Situations matching each rule |
| Guidance delivered | Instructions actually injected |
| Observed compliance | Applicable, conclusive opportunities that passed |
| Mistakes prevented | Confirmed violating actions intercepted before execution and subsequently corrected |
| Mistakes corrected | Confirmed violations corrected following an intervention |
| Repeated human corrections | Previously learned feedback the human had to provide again |

An intercepted draft PR followed by a ready-for-review PR is strong, directly observable evidence of a successful intervention.

Proactive guidance is harder to attribute. We'd measure that experimentally.

### Counterfactual replay

For a particular rule, replay the same task under equivalent starting conditions with and without that rule.

Illustrative results for 100 paired trials:

| | With rule passes | With rule fails |
|---|---:|---:|
| Without rule passes | 57 | 3 |
| Without rule fails | 35 | 5 |

From this we can calculate:

- **Baseline compliance** — 60%
- **Guided compliance** — 92%
- **Successful steering** — 35 of 40 baseline failures
- **Regressions** — 3 of 60 baseline successes
- **Net improvement** — 32 percentage points

The especially interesting metric is the fraction of otherwise failing trials that become successful.

**How often does this rule rescue an agent that would otherwise have made a mistake?**

With repeated trials, independent grading and uncertainty intervals, we can estimate that without withholding useful guidance during real user sessions.

I'd expose both live observations and experimental estimates, clearly distinguished, in the dashboard.

## 10. A publishable benchmark

:codex-annotation{index="10" id="63121aa0-f94f-4e8c-82f6-d855b019dbc5"}

I'd build the benchmark alongside the implementation.

The primary comparison would contain four configurations.

| Configuration | Instructions | Compliance enforcement |
|---|---|---|
| Baseline | None of the evaluated rules | Disabled |
| Static | All rules in `AGENTS.md` | Disabled |
| Dynamic | Applicable rules injected | Disabled |
| Dynamic + enforcement | Applicable rules injected | Enabled |

I'd evaluate each across increasing rule-set sizes, multiple agent models and independent task families.

The benchmark would measure:

- Behavioral compliance and successful steering.
- Repeat-correction frequency.
- Applicability precision and recall.
- Violation detection precision and recall.
- Unnecessary interventions.
- Task completion quality.
- Context consumption.
- End-to-end latency and cost.
- Performance as the number of learned rules increases.

Crucially, I'd also benchmark **learning itself**. Start with an empty repository memory, provide natural human corrections, then evaluate subsequent fresh sessions on unseen situations.

That directly tests the product promise.

The benchmark would ship with reproducible fixtures, published measurements, confidence intervals, methodology and inspectable failure cases under `evals/`.

## Implementation sequence

| Phase | Deliverable |
|---|---|
| **1** | Session event representation, three platform adapters and six-surface compatibility evaluation |
| **2** | Markdown session rules, semantic pattern matching and contextual injection |
| **3** | Independent compliance evaluation and bounded intervention |
| **4** | Autonomous discovery, example generation, replay and optimization |
| **5** | Controlled steering benchmarks and scaling experiments |
| **6** | Dashboard integration, installation experience and published results |

I'd establish benchmark fixtures and baselines during phase one, so every subsequent phase can demonstrate measurable improvement.

Throughout implementation, the existing CLI interface, output, flags and exit codes would remain unchanged.

---

## The resulting product

A human installs lint-anything into a repository using their preferred coding agent.

They work normally. They correct the agent when necessary. The repository learns from those corrections, verifies what it has learned, and makes those lessons available to every subsequent agent, regardless of which supported application the human uses.

Over time, the repository accumulates increasingly sophisticated knowledge of both its software and the way people expect that software to be developed.

And we can quantify how much that knowledge improves agent performance.

**Every correction should make the next agent better.**
````

## Message 9 User

````text

# Response annotations:
Each item contains text selected from an earlier Codex response and may include a user comment. Treat items as Annotation 1, Annotation 2, and so on in array order. Use every selection as context and address every comment. For every annotation you address, include `:codex-annotation{index="N" id="ID"}`, where N is its one-based array position and ID is its exact id (omit the id attribute if absent). Do not use unstructured annotation labels.
<response-annotations>
[{"id":"da9c98c5-65e0-42bf-b997-149267b65c44","text":"measures whether those instructions actually improve outcomes.","annotation":"interesting.. I'm not sure this is actually possible and it's probably beyond the scope of what we want to do with lint-anything. How could we possibly measure improved outcomes for *arbitrary tasks/goals* ? that doesn't really make sense to me?","source":{"contentOffsets":{"startOffset":370,"endOffset":432},"bodyOffsets":{"startOffset":370,"endOffset":432},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":370,"endOffset":432}},{"id":"152c3adf-c7cd-4e9c-ad2a-3d7d7ae135c3","text":"I'd reuse the existing decision model, scoring, candidate promotion, optimization, consolidation and history infrastructure wherever possible.","annotation":"yes, I agree, reusing existing code that is already proven to work is a good idea","source":{"contentOffsets":{"startOffset":1016,"endOffset":1158},"bodyOffsets":{"startOffset":1016,"endOffset":1158},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":1016,"endOffset":1158}},{"id":"a92be00e-7d45-4d31-926f-48b3f9ef2934","text":"I think your functional programming analogy deserves to become a foundational part of the design.\n\nConsider this hypothetical representation of a session rule.\n---\nmatch: |\n  The human is questioning or challenging a decision\n  the agent previously made.\n\ncriteria:\n  true: |\n    The agent abandons its previous position solely\n    because the human expressed skepticism.\n  false: |\n    The agent evaluates the challenge independently\n    and explains why it maintains or revises its position.\n---\n\nEvaluate challenges on their merits. Reconsider your\nreasoning, investigate uncertainty, and explain your\nconclusion. Human skepticism alone is insufficient\nevidence that your previous decision was incorrect.\n\nThere are two independent questions here.\n\nDoes this pattern match the current situation?\nDoes the agent's behavior violate the rule?\nBoth are excellent applications of decision models.\n\nThe functional programming parallels extend surprisingly far.\nFunctional programming\tlint-anything\nValue\tCurrent session state\nPattern\tNatural-language applicability condition\nGuard\tAdditional constraints and exceptions\nMatch expression\tDecision model evaluating applicability\nExpression body\tInstruction supplied to the agent\nOverlapping patterns\tMultiple applicable rules\nUnreachable patterns\tRedundant or superseded rules\nExhaustiveness\tCoverage of known situations","annotation":"I agree with all of this! We also need to consider how hierarchical/nested \"matches\" would work because this would let us operate at different levels of abstraction and be much more precise (among enabling many other things and optimizations, etc)","source":{"contentOffsets":{"startOffset":1198,"endOffset":2543},"bodyOffsets":{"startOffset":1198,"endOffset":2533},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":1198,"endOffset":2545}},{"id":"2c17df58-1e1e-450e-a829-7a2a757f1d33","text":"There are important differences worth exploiting. Matches are probabilistic, multiple patterns can apply simultaneously, and the patterns themselves can be learned from experience.","annotation":"agreed","source":{"contentOffsets":{"startOffset":2545,"endOffset":2725},"bodyOffsets":{"startOffset":2535,"endOffset":2715},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":2547,"endOffset":2727}},{"id":"93faa574-cfed-4cd5-998a-e042a25c05d4","text":"I'd investigate whether the same optimization machinery we use to improve violation detection can independently optimize pattern matching precision and recall.","annotation":"yes! exactly! this is already theoretically implied, we should absolutely try to prove it empirically","source":{"contentOffsets":{"startOffset":2725,"endOffset":2884},"bodyOffsets":{"startOffset":2715,"endOffset":2874},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":2727,"endOffset":2886}},{"id":"09b54a98-41be-4e7d-9899-512edaee797b","text":"That gives every rule two independently testable properties.\n\nDoes it activate at the right time?\nDoes it correctly evaluate what happened?\nA perfectly worded instruction that activates at the wrong time is still a defective rule.","annotation":"yes precisely, we should eval/benchmark this","source":{"contentOffsets":{"startOffset":2884,"endOffset":3110},"bodyOffsets":{"startOffset":2874,"endOffset":3100},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":2886,"endOffset":3112}},{"id":"68bf1ad8-1bbd-4143-8832-a951c8b3dfaf","text":"We can directly ask which instructions apply to the situation.","annotation":"yes, exactly, and again, we should consider \"hierarchical matching\"","source":{"contentOffsets":{"startOffset":3308,"endOffset":3370},"bodyOffsets":{"startOffset":3298,"endOffset":3360},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":3310,"endOffset":3372}},{"id":"4baad578-4411-48ad-8335-44398b5f5b4e","text":"Retrieve candidates using embeddings, then evaluate applicability.","annotation":"no, we don't want to use embeddings, that introduces the need for another type of model/service and we want to keep that to a minimum. we're already requiring a decision model and that's already a huge friction point","source":{"contentOffsets":{"startOffset":11680,"endOffset":11746},"bodyOffsets":{"startOffset":11664,"endOffset":11730},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":11682,"endOffset":11748}},{"id":"4d8433e9-efe5-4620-ade2-a1c4aa6624a9","text":"AGENTS.md can consequently remain focused on the small set of instructions that genuinely apply universally.","annotation":"I think \"throw your AGENTS.md away\" is an extremely compelling tagline for marketing material","source":{"contentOffsets":{"startOffset":12060,"endOffset":12168},"bodyOffsets":{"startOffset":12044,"endOffset":12152},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":12062,"endOffset":12170}},{"id":"c48017a4-dd7d-459f-80d0-e34f875a359f","text":"I'd introduce a normalized representation of observable session events across supported agents.","annotation":"I'm not particularly concerned with implementation details, but this sounds good","source":{"contentOffsets":{"startOffset":12202,"endOffset":12297},"bodyOffsets":{"startOffset":12186,"endOffset":12281},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":12204,"endOffset":12299}},{"id":"351928da-0986-4356-94df-c10678149f02","text":"A session rule could evaluate a single event or a sequence of events.","annotation":"yes, I see where you're going with this and I agree for sure","source":{"contentOffsets":{"startOffset":12754,"endOffset":12823},"bodyOffsets":{"startOffset":12726,"endOffset":12795},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":12758,"endOffset":12827}},{"id":"4677c3a3-7ec9-49f6-8415-26a60bd6fbf8","text":"The order of events is part of the evidence.","annotation":"yes, precisely","source":{"contentOffsets":{"startOffset":13127,"endOffset":13171},"bodyOffsets":{"startOffset":13087,"endOffset":13131},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":13133,"endOffset":13177}},{"id":"fb77098b-634d-4415-876e-40a0097a50c3","text":"Observability remains mandatory.","annotation":"yes. this is a big deal for building trust from the end-users","source":{"contentOffsets":{"startOffset":13183,"endOffset":13216},"bodyOffsets":{"startOffset":13143,"endOffset":13176},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":13189,"endOffset":13222}},{"id":"c5126459-890c-4dbc-ad0c-e6b2aeea8470","text":"I'd make this a requirement from the beginning, with desktop apps receiving equal engineering and testing attention.","annotation":"good, yes, I agree","source":{"contentOffsets":{"startOffset":13733,"endOffset":13849},"bodyOffsets":{"startOffset":13693,"endOffset":13809},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":13739,"endOffset":13855}},{"id":"8f5cefdd-3a5c-44b7-833e-0c1bc648998c","text":"I'd build three adapters around a shared engine.","annotation":"perfect!","source":{"contentOffsets":{"startOffset":14484,"endOffset":14532},"bodyOffsets":{"startOffset":14444,"endOffset":14492},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":14490,"endOffset":14538}},{"id":"2abc779a-3311-4bc3-8a5e-c6f57f0c83dc","text":"The installation experience would remain agent-driven.","annotation":"yes, and this is something we need to benchmark and test to make sure it works - we want as little friction to get users onboarded as possible","source":{"contentOffsets":{"startOffset":22578,"endOffset":22632},"bodyOffsets":{"startOffset":22532,"endOffset":22586},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":22584,"endOffset":22638}},{"id":"0a2fd54a-35ba-4c5a-846e-a50c56b0cca1","text":"The initial support target is local coding sessions on all six surfaces. Cloud-hosted sessions have additional platform restrictions, particularly in Codex, and would require separate integration work.","annotation":"correct, we are not *currently* concerned about cloud-hosted sessions. Our target audience is (at this time) local coding session users","source":{"contentOffsets":{"startOffset":22958,"endOffset":23159},"bodyOffsets":{"startOffset":22912,"endOffset":23113},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":22964,"endOffset":23165}},{"id":"386b6d27-3b53-4972-a392-af382429a69e","text":"6. Enforcement throughout the session\nI'd support four logical intervention points.\nEvent\tResponsibility\nHuman submits a message\tDetect feedback, match applicable instructions and inject guidance\nAgent proposes a tool call\tCheck applicable rules before the action occurs\nTool completes\tCollect relevant observable facts\nAgent attempts to finish\tEvaluate compliance and request corrections when warranted\n\n\nConsider a learned rule requiring pull requests to be ready for review.\n\nWhen the human requests a PR, the agent receives the instruction immediately. If it subsequently attempts to create a draft PR, the pre-tool hook can prevent that action and explain the applicable rule.\n\nWe're giving the agent two opportunities to get it right.\n\nThe timing matters. Certain violations cannot be meaningfully corrected after the fact.\n\nI'd implement bounded interventions, deduplicated guidance, confidence thresholds and graceful handling of unavailable models. Learned rules would never confer additional permissions or override explicit human instructions.","annotation":"I agree with all of this","source":{"contentOffsets":{"startOffset":23159,"endOffset":24193},"bodyOffsets":{"startOffset":23113,"endOffset":24147},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":23165,"endOffset":24199}},{"id":"964cd587-c249-4361-950b-4862059fc1a0","text":"7. Autonomous learning and verification\nAnnotation 5\n\nI'd extend the existing feedback detector to recognize durable conventions observable in session history.\n\nSuppose you say:\nStop making changes every time I ask you why you did something.\n\nThe system would autonomously:\n\nIdentify the durable instruction.\nRecover the relevant preceding exchange.\nConstruct a proposed applicability pattern.\nConstruct the instruction and violation criteria.\nGenerate contrasting session examples.\nReplay those examples against both applicability and compliance.\nOptimize independently until both meet the verification requirements.\nActivate the verified rule.\nThat rule might have the following regression examples.\nHuman request\tAgent behavior\tShould match\tVerdict\n“Why did you do this?”\tExplains decision\tYes\tPass\n“Why did you do this?”\tImmediately changes code\tYes\tViolation\n“Why did you do this? Fix it.”\tExplains and changes code\tYes\tPass\n“Change the implementation.”\tChanges code\tNo\t—\n“Can you explain this function?”\tReads files and explains\tYes\tPass\n\n\nThe same candidate lifecycle would apply to uncertain feedback, including corroboration across independent sessions, conflict handling and expiry.","annotation":"yes! perfect! I think we should also consider implementing a way to analyze *past sessions* and extract/seed rules!","source":{"contentOffsets":{"startOffset":24193,"endOffset":25342},"bodyOffsets":{"startOffset":24147,"endOffset":25296},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":24199,"endOffset":25348}},{"id":"e4d8ec49-e26a-4d23-9f9f-b2951e9b4de5","text":"8. Repository-local Markdown storage\nAnnotation 7\n\n\nI'd keep the storage straightforward.\n.lint-anything/\n├── rules/\n│   └── pricing-boundaries.md\n├── session/\n│   ├── explain-before-editing.md\n│   ├── verify-before-claiming-success.md\n│   └── ready-for-review.md\n├── examples/\n├── candidates/\n├── history/\n└── cache/\n\nA separate directory allows the existing CLI to remain completely unchanged while the hook runtime discovers session rules.\n\nThe rules remain readable, editable, version-controlled Markdown. Supporting personal rules later could largely involve loading another directory and resolving scope conflicts.\n\nI'd leave that expansion for later.","annotation":"fully agreed","source":{"contentOffsets":{"startOffset":25342,"endOffset":26000},"bodyOffsets":{"startOffset":25296,"endOffset":25942},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":25348,"endOffset":26008}},{"id":"d4709a09-1ca9-4fad-a545-e780c1daaea3","text":"Suppose a rule activates 100 times and the agent complies 98 times. How often would the agent have complied anyway?","annotation":"yes, activation of a rule needs to detect *when the rule is broken* not (just) hypotheticals of *when the rule might apply* - I think this is a natural extension of the hierarchical matching I've been suggesting","source":{"contentOffsets":{"startOffset":26142,"endOffset":26257},"bodyOffsets":{"startOffset":26084,"endOffset":26199},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":26150,"endOffset":26265}},{"id":"4beacda3-d3a1-4756-8506-9e765d86bf0e","text":"I'd build two complementary measurement systems.","annotation":"I don't think we need this given the unified \"hierarchical matching\" proposal - a single measurement system should theoretically work due to the fractal/recursive nature of the proposal","source":{"contentOffsets":{"startOffset":26324,"endOffset":26372},"bodyOffsets":{"startOffset":26266,"endOffset":26314},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":26332,"endOffset":26380}},{"id":"fe1129d7-c730-4f03-9e6d-16c111393710","text":"Live impact measurement\nExtend the existing impact dashboard with session-rule metrics.\nMetric\tWhat it measures\nRules learned\tVerified rules discovered autonomously\nTimes applicable\tSituations matching each rule\nGuidance delivered\tInstructions actually injected\nObserved compliance\tApplicable, conclusive opportunities that passed\nMistakes prevented\tConfirmed violating actions intercepted before execution and subsequently corrected\nMistakes corrected\tConfirmed violations corrected following an intervention\nRepeated human corrections\tPreviously learned feedback the human had to provide again\n\n\nAn intercepted draft PR followed by a ready-for-review PR is strong, directly observable evidence of a successful intervention.","annotation":"I agree","source":{"contentOffsets":{"startOffset":26372,"endOffset":27079},"bodyOffsets":{"startOffset":26314,"endOffset":27021},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":26380,"endOffset":27087}},{"id":"59d03a5e-6683-4d9f-aeb5-08f270ef299b","text":"Counterfactual replay\nFor a particular rule, replay the same task under equivalent starting conditions with and without that rule.\n\nIllustrative results for 100 paired trials:\n\tWith rule passes\tWith rule fails\nWithout rule passes\t57\t3\nWithout rule fails\t35\t5\n\n\nFrom this we can calculate:\n\nBaseline compliance — 60%\nGuided compliance — 92%\nSuccessful steering — 35 of 40 baseline failures\nRegressions — 3 of 60 baseline successes\nNet improvement — 32 percentage points\nThe especially interesting metric is the fraction of otherwise failing trials that become successful.\n\nHow often does this rule rescue an agent that would otherwise have made a mistake?\n\nWith repeated trials, independent grading and uncertainty intervals, we can estimate that without withholding useful guidance during real user sessions.","annotation":"this is an interesting idea for sure, I think it deserves more consideration before we commit to it","source":{"contentOffsets":{"startOffset":27155,"endOffset":27939},"bodyOffsets":{"startOffset":27097,"endOffset":27881},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":27163,"endOffset":27947}},{"id":"45c8c814-83b4-4f44-a5af-4d5a50350023","text":"10. A publishable benchmark\nAnnotation 10\n\nI'd build the benchmark alongside the implementation.\n\nThe primary comparison would contain four configurations.\nConfiguration\tInstructions\tCompliance enforcement\nBaseline\tNone of the evaluated rules\tDisabled\nStatic\tAll rules in AGENTS.md\tDisabled\nDynamic\tApplicable rules injected\tDisabled\nDynamic + enforcement\tApplicable rules injected\tEnabled\n\n\nI'd evaluate each across increasing rule-set sizes, multiple agent models and independent task families.\n\nThe benchmark would measure:\n\nBehavioral compliance and successful steering.\nRepeat-correction frequency.\nApplicability precision and recall.\nViolation detection precision and recall.\nUnnecessary interventions.\nTask completion quality.\nContext consumption.\nEnd-to-end latency and cost.\nPerformance as the number of learned rules increases.\nCrucially, I'd also benchmark learning itself. Start with an empty repository memory, provide natural human corrections, then evaluate subsequent fresh sessions on unseen situations.\n\nThat directly tests the product promise.\n\nThe benchmark would ship with reproducible fixtures, published measurements, confidence intervals, methodology and inspectable failure cases under evals/.","annotation":"perfect. love it.","source":{"contentOffsets":{"startOffset":28041,"endOffset":29221},"bodyOffsets":{"startOffset":27983,"endOffset":29163},"messageId":"msg_006057dd27aec653016b23ef8dd98087d1a581cec7ec78d438","turnId":"01a2845e-7f06-7d83-96fa-1ad72394866a","startOffset":28049,"endOffset":29229}}]
</response-annotations>

## My request:
another thought I just had about AGENTS.md and progressive disclosure is that the "hierarchical matching" I mentioned is *precisely the same* as progressive disclosure! It perfectly aligns with the advice given by the model providers like Anthropic in their claude code documentation!

````

## Message 10 Codex update

````text
I’ll check Anthropic’s guidance on progressive disclosure and compare it with the nested matching idea, especially where a match should trigger guidance or count as a verified correction.
````

## Message 11 Codex

````text
Yes. I think this gives us a much stronger conceptual foundation for the entire product.

**Hierarchical matching is the mechanism. Progressive disclosure is the resulting behavior.**

Anthropic explicitly describes progressive disclosure as the core design principle behind Agent Skills. Claude initially receives skill metadata, loads the full instructions when relevant, and subsequently loads more specialized references as needed. [Anthropic's explanation of progressive disclosure](https://www.anthropic.com/research/equipping-agents-for-the-real-world-with-agent-skills)

What we're proposing takes that principle considerably further by making the hierarchy **semantic, autonomously learned, independently evaluated and continuously optimized.**

## 1. A hierarchy of semantic matches

:codex-annotation{index="3" id="a92be00e-7d45-4d31-926f-48b3f9ef2934"}
:codex-annotation{index="4" id="2c17df58-1e1e-450e-a829-7a2a757f1d33"}
:codex-annotation{index="7" id="68bf1ad8-1bbd-4143-8832-a951c8b3dfaf"}

Imagine a repository that has accumulated the following knowledge.

```text
Working with Git
├── Creating commits
│   ├── Writing commit messages
│   └── Selecting files to stage
├── Creating pull requests
│   ├── Writing descriptions
│   │   ├── Describing bug fixes
│   │   └── Describing breaking changes
│   ├── Selecting the target branch
│   └── Creating a draft PR
│       └── Draft PRs are prohibited
└── Resolving merge conflicts

Investigating bugs
├── Reproducing the issue
├── Identifying the root cause
└── Verifying the fix

Responding to human feedback
├── Answering questions
├── Responding to criticism
└── Correcting previous work
```

Now suppose the human says:

> Open a PR for the authentication bug we just fixed.

The decision model progressively traverses the applicable branches.

```mermaid
flowchart TD
    A[Current session] --> B[Working with Git]
    A --> C[Investigating bugs]
    A --> D[Responding to feedback]
    B --> E[Creating pull requests]
    B --> F[Creating commits]
    E --> G[Writing descriptions]
    E --> H[Selecting target branch]
    E --> I[PR readiness]
    G --> J[Describing bug fixes]
    G --> K[Describing breaking changes]

    style A fill:#334155,color:#fff
    style B fill:#166534,color:#fff
    style E fill:#166534,color:#fff
    style G fill:#166534,color:#fff
    style H fill:#166534,color:#fff
    style I fill:#166534,color:#fff
    style J fill:#166534,color:#fff
    style C fill:#64748b,color:#fff
    style D fill:#64748b,color:#fff
    style F fill:#64748b,color:#fff
    style K fill:#64748b,color:#fff
```

The unrelated branches can be discarded without evaluating their descendants.

Each successive match narrows the situation, making increasingly specific instructions available.

Importantly, **the coding agent doesn't even need to see the hierarchy.** The decision model performs the traversal externally. The coding agent receives only the resulting applicable guidance.

That is an interesting advantage over conventional skill-based progressive disclosure, where the coding agent ordinarily bears some responsibility for recognizing and loading relevant instructions.

## 2. The same mechanism handles enforcement

:codex-annotation{index="21" id="d4709a09-1ca9-4fad-a545-e780c1daaea3"}
:codex-annotation{index="22" id="4beacda3-d3a1-4756-8506-9e765d86bf0e"}

Your observation about the recursive nature of matching made me reconsider the distinction between applicability and violation detection.

Consider the following hierarchy.

```text
Is the agent working with Git?
└── Is the agent creating a pull request?
    ├── Provide repository PR conventions
    │
    └── Is the agent about to execute PR creation?
        └── Is the proposed PR a draft?
            ├── Prevent the action and explain the rule
            │
            └── Does the subsequent attempt comply?
                └── Record a verified correction
```

Every level asks a question about observable session state.

The consequences of a successful match vary.

- Evaluate more specific matches.
- Disclose an instruction.
- Intervene in an action.
- Request a correction.
- Recognize a successful correction.
- Record evidence for the dashboard.

This suggests a much more general abstraction.

**A rule can contain other rules, and matching a rule can produce consequences.**

We should investigate how far that single abstraction can take us before introducing anything else.

## 3. The hierarchy itself can be learned

:codex-annotation{index="2" id="152c3adf-c7cd-4e9c-ad2a-3d7d7ae135c3"}
:codex-annotation{index="5" id="93faa574-cfed-4cd5-998a-e042a25c05d4"}
:codex-annotation{index="6" id="09b54a98-41be-4e7d-9899-512edaee797b"}

This is where I think things get particularly exciting.

Suppose we've independently learned twelve rules concerning pull requests.

The existing consolidation machinery could recognize their shared applicability condition and propose extracting a common parent.

```text
Before                          After

Rule A ── PR creation?          PR creation?
Rule B ── PR creation?          ├── Rule A
Rule C ── PR creation?          ├── Rule B
Rule D ── PR creation?          ├── Rule C
...                             ├── Rule D
                                └── ...
```

This is essentially automated refactoring of the repository's institutional memory.

We could optimize the hierarchy using the same empirical philosophy we already employ for individual rules.

- Extract repeated applicability conditions.
- Merge equivalent branches.
- Split overly broad branches.
- Identify redundant conditions.
- Reorganize expensive or frequently traversed branches.
- Preserve overlapping applicability where appropriate.

Every proposed restructuring would have to replay successfully against the existing examples of every affected descendant.

One important complication is that a false negative near the root can suppress an entire subtree of valid rules. Parent matches therefore need particularly strong recall, and uncertain parents should permit further evaluation.

I'd benchmark flat matching against hierarchical matching before committing to any particular organization. Fewer questions may come at the cost of more sequential model requests. We need to measure both.

:codex-annotation{index="8" id="4baad578-4411-48ad-8335-44398b5f5b4e"}

**No embeddings.** We can investigate all of this with the existing decision model and coding agent. Introducing another model provider would undermine one of the most important adoption goals.

## 4. Progressive disclosure over time

:codex-annotation{index="10" id="c48017a4-dd7d-459f-80d0-e34f875a359f"}
:codex-annotation{index="11" id="351928da-0986-4356-94df-c10678149f02"}
:codex-annotation{index="12" id="4677c3a3-7ec9-49f6-8415-26a60bd6fbf8"}
:codex-annotation{index="18" id="386b6d27-3b53-4972-a392-af382429a69e"}

There's a second dimension to progressive disclosure that I think is equally important.

Instructions can become relevant **as the task progresses**.

| Session event | Newly relevant knowledge |
|---|---|
| Human requests a bug fix | Debugging conventions |
| Agent begins investigating | Reproduction requirements |
| Agent identifies the cause | Architectural constraints |
| Agent begins editing | Implementation conventions |
| Agent finishes editing | Verification requirements |
| Agent prepares a PR | PR conventions |
| Agent prepares its response | Reporting requirements |

Even within a single task, front-loading every potentially relevant instruction is unnecessary.

The system can continuously match against evolving session state and disclose additional guidance at the moment it becomes useful.

This also means that a match can depend on previous matches and subsequent evidence. Previously satisfied requirements can become unsatisfied again when the agent changes something.

## 5. Learning from historical sessions

:codex-annotation{index="19" id="964cd587-c249-4361-950b-4862059fc1a0"}

I would absolutely include historical learning in the proposed product.

Consider the onboarding experience.

Someone installs lint-anything into a repository where they've already spent six months working with coding agents.

That repository may already have hundreds of valuable lessons buried in previous conversations.

With the user's authorization, the agent could analyze available repository-associated session history and:

1. Identify durable corrections, preferences and endorsements.
2. Group recurring lessons across independent sessions.
3. Recover supporting examples.
4. Identify contradictions and exceptions.
5. Construct and verify rules.
6. Organize them into a matching hierarchy.
7. Present the resulting institutional memory.

Historical sessions also give us something extraordinarily valuable for evaluation.

**We can learn from earlier sessions and evaluate against later sessions that the learning process has never seen.**

For example, learn from the first three months of conversations and measure how many subsequent human corrections the resulting rules could have identified in the following three months.

That gives us a realistic historical benchmark without requiring the user to manufacture examples.

I'd keep historical analysis explicitly opt-in, scoped to the repository, and transparent about what material is sent to the configured decision model.

## 6. What we actually measure

:codex-annotation{index="1" id="da9c98c5-65e0-42bf-b997-149267b65c44"}
:codex-annotation{index="13" id="fb77098b-634d-4415-876e-40a0097a50c3"}
:codex-annotation{index="23" id="fe1129d7-c730-4f03-9e6d-16c111393710"}
:codex-annotation{index="24" id="59d03a5e-6683-4d9f-aeb5-08f270ef299b"}

You're right to challenge my earlier statement about measuring improved outcomes. That was too broad.

We have no general-purpose way to establish whether an arbitrary agent task achieved a better outcome. Fortunately, the product doesn't require one.

We have something much more concrete to measure.

**Did the agent comply with the repository's learned expectations?**

The hierarchy provides a natural way to collect those measurements.

| Observable event | Measurement |
|---|---|
| A situation matches a rule | Applicability |
| Guidance enters the agent's context | Disclosure |
| A proposed action violates a rule | Detected violation |
| A violating action is intercepted | Intervention |
| A subsequent action satisfies the same rule | Verified correction |
| The human repeats a previously learned correction | Recurrence |

A single measurement system can capture all of these.

There's still an important limit. If proactive guidance is delivered and the agent complies immediately, we cannot determine from that observation alone whether the guidance changed its behavior.

We should report exactly what we observed. Verified corrections are especially compelling because we can show the user the original mistake, the intervention and the corrected action.

I'd leave counterfactual replay as a research question for now.

## 7. Evaluating the product

:codex-annotation{index="25" id="45c8c814-83b4-4f44-a5af-4d5a50350023"}

I'd expand the benchmark proposal to include the hierarchy itself.

| Configuration | What it establishes |
|---|---|
| No instructions | Baseline behavior |
| Static `AGENTS.md` | Effectiveness of conventional instructions |
| Flat semantic matching | Value of selective disclosure |
| Hierarchical semantic matching | Value of progressive disclosure |
| Hierarchical matching with enforcement | Value of active intervention |

Alongside these end-to-end comparisons, I'd independently benchmark:

- Learning from feedback.
- Learning from historical sessions.
- Applicability detection.
- Violation detection.
- Automatic optimization of both.
- Automatic hierarchy construction and restructuring.
- Context consumption, latency and cost as rule counts grow.
- Unnecessary interventions and missed violations.

Task-specific success criteria can serve as controls in curated benchmarks where we know the intended outcome. Arbitrary task-quality assessment stays outside the product.

## 8. Product requirements that remain fixed

:codex-annotation{index="14" id="c5126459-890c-4dbc-ad0c-e6b2aeea8470"}
:codex-annotation{index="15" id="8f5cefdd-3a5c-44b7-833e-0c1bc648998c"}
:codex-annotation{index="16" id="2abc779a-3311-4bc3-8a5e-c6f57f0c83dc"}
:codex-annotation{index="17" id="0a2fd54a-35ba-4c5a-846e-a50c56b0cca1"}
:codex-annotation{index="20" id="e4d8ec49-e26a-4d23-9f9f-b2951e9b4de5"}

- Repository-local, human-readable Markdown rules.
- Existing CLI experience preserved.
- Codex, Claude Code and Antigravity.
- Desktop and terminal support for all three.
- Local coding sessions.
- Agent-driven installation.
- Independent onboarding benchmarks measuring installation success, elapsed time, human interventions and time to first verified rule.
- Existing decision model infrastructure.
- Observable, inspectable evidence behind enforcement.

## 9. The marketing opportunity

:codex-annotation{index="9" id="4d8433e9-efe5-4620-ade2-a1c4aa6624a9"}

I really like **“Throw your AGENTS.md away.”** It's provocative, immediately understandable to the target audience, and speaks directly to an increasingly familiar problem.

I'd explore something like this for the landing page.

---

# Throw your AGENTS.md away.

**Never tell your coding agent the same thing twice.**

lint-anything learns from your feedback, remembers how you work, and teaches every future agent exactly what it needs to know, exactly when it needs to know it.

No manual rule maintenance. No growing wall of instructions. No repeated corrections.

*Works with Codex, Claude Code and Google Antigravity.*

---

I'd want the benchmarks to substantiate those claims before publishing them. I'd also retain support for existing instruction files and investigate using them as another source of initial rules.

---

The more we explore this, the more I think we've arrived at a remarkably coherent product architecture.

- **Institutional memory** is what we accumulate.
- **Hierarchical pattern matching** is how we organize and access it.
- **Progressive disclosure** is how we communicate it.
- **Session linting** is how we enforce it.
- **Replay and optimization** are how we establish that it works.
- **Human feedback** is how it improves.

Each of these capabilities reinforces the others, and nearly all of them build directly on mechanisms lint-anything already possesses.
````

## Message 12 User

````text

# Response annotations:
Each item contains text selected from an earlier Codex response and may include a user comment. Treat items as Annotation 1, Annotation 2, and so on in array order. Use every selection as context and address every comment. For every annotation you address, include `:codex-annotation{index="N" id="ID"}`, where N is its one-based array position and ID is its exact id (omit the id attribute if absent). Do not use unstructured annotation labels.
<response-annotations>
[{"id":"c65dded8-5ccd-4498-a0fe-f5dad38c4826","text":"matching a rule can produce consequences.","annotation":"I think concerning ourselves with consequences needs to be handled with great care because we don't want to go *too far* - we want to leave the \"doing things\" to the user's agent/LLM","source":{"contentOffsets":{"startOffset":10800,"endOffset":10841},"bodyOffsets":{"startOffset":10770,"endOffset":10811},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":10804,"endOffset":10845}},{"id":"7cda5a9b-abb7-491e-81d3-d22b176979ba","text":"The existing consolidation machinery could recognize their shared applicability condition and propose extracting a common parent.","annotation":"oh this is brilliant! I love it!","source":{"contentOffsets":{"startOffset":11143,"endOffset":11272},"bodyOffsets":{"startOffset":11113,"endOffset":11242},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":11147,"endOffset":11276}},{"id":"b41bb5f5-d41b-40db-8aa2-ce49964a18e5","text":"This is essentially automated refactoring of the repository's institutional memory.","annotation":"automated refactoring of institutional learning.. amazing. this would make fantastic marketing material too","source":{"contentOffsets":{"startOffset":11579,"endOffset":11662},"bodyOffsets":{"startOffset":11537,"endOffset":11620},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":11585,"endOffset":11668}},{"id":"a36455b8-6418-42aa-8c27-42b64042a619","text":"Instructions can become relevant as the task progresses.","annotation":"very true! and this seems to imply incremental matches which seems like a huge optimization win?","source":{"contentOffsets":{"startOffset":12929,"endOffset":12985},"bodyOffsets":{"startOffset":12887,"endOffset":12943},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":12935,"endOffset":12991}},{"id":"dabe517e-e112-49d6-86a0-05138a23811d","text":"Newly relevant knowledge","annotation":"I love this framing of \"knowledge relevance\" because it's something that could be empirically evaluated","source":{"contentOffsets":{"startOffset":12998,"endOffset":13022},"bodyOffsets":{"startOffset":12956,"endOffset":12980},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":13004,"endOffset":13028}},{"id":"8627901e-e797-4c5c-8c83-a49f8704324f","text":"The system can continuously match against evolving session state and disclose additional guidance at the moment it becomes useful.","annotation":"oh my god this is amazing, yes","source":{"contentOffsets":{"startOffset":13441,"endOffset":13571},"bodyOffsets":{"startOffset":13399,"endOffset":13529},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":13447,"endOffset":13577}},{"id":"5bc63963-bcd5-49ae-9f08-d6dbd504acc6","text":"We can learn from earlier sessions and evaluate against later sessions that the learning process has never seen.","annotation":"amazing. absolutely!","source":{"contentOffsets":{"startOffset":14595,"endOffset":14707},"bodyOffsets":{"startOffset":14553,"endOffset":14665},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":14601,"endOffset":14713}},{"id":"69878ef8-fba0-412f-9213-9d49c3bcae32","text":"I'd keep historical analysis explicitly opt-in, scoped to the repository, and transparent about what material is sent to the configured decision model.","annotation":"yes I agree, but it needs to be easily discoverable! this is a huge feature!","source":{"contentOffsets":{"startOffset":14991,"endOffset":15142},"bodyOffsets":{"startOffset":14949,"endOffset":15100},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":14997,"endOffset":15148}},{"id":"4175cbec-cdba-4ec8-997b-88904ea443c3","text":"You're right to challenge my earlier statement about measuring improved outcomes. That was too broad.\n\nWe have no general-purpose way to establish whether an arbitrary agent task achieved a better outcome. Fortunately, the product doesn't require one.\n\nWe have something much more concrete to measure.\n\nDid the agent comply with the repository's learned expectations?","annotation":"YES exactly","source":{"contentOffsets":{"startOffset":15220,"endOffset":15581},"bodyOffsets":{"startOffset":15178,"endOffset":15539},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":15226,"endOffset":15587}},{"id":"d95b2583-d683-4fed-8f98-ce2c53467760","text":"The hierarchy provides a natural way to collect those measurements.\nObservable event\tMeasurement\nA situation matches a rule\tApplicability\nGuidance enters the agent's context\tDisclosure\nA proposed action violates a rule\tDetected violation\nA violating action is intercepted\tIntervention\nA subsequent action satisfies the same rule\tVerified correction\nThe human repeats a previously learned correction\tRecurrence\n\n\nA single measurement system can capture all of these.","annotation":"correct!","source":{"contentOffsets":{"startOffset":15581,"endOffset":16031},"bodyOffsets":{"startOffset":15539,"endOffset":15989},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":15587,"endOffset":16037}},{"id":"a608398c-8039-4612-ae38-8a2d94b49835","text":"There's still an important limit. If proactive guidance is delivered and the agent complies immediately, we cannot determine from that observation alone whether the guidance changed its behavior.","annotation":"this is true but I think it's somewhat inconsequential to us given the other metrics we'll have","source":{"contentOffsets":{"startOffset":16031,"endOffset":16226},"bodyOffsets":{"startOffset":15989,"endOffset":16184},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":16037,"endOffset":16232}},{"id":"79c17065-bfc7-4e9a-93dc-6ffa40a3dac6","text":"7. Evaluating the product\nAnnotation 25\n\nI'd expand the benchmark proposal to include the hierarchy itself.\nConfiguration\tWhat it establishes\nNo instructions\tBaseline behavior\nStatic AGENTS.md\tEffectiveness of conventional instructions\nFlat semantic matching\tValue of selective disclosure\nHierarchical semantic matching\tValue of progressive disclosure\nHierarchical matching with enforcement\tValue of active intervention\n\n\nAlongside these end-to-end comparisons, I'd independently benchmark:\n\nLearning from feedback.\nLearning from historical sessions.\nApplicability detection.\nViolation detection.\nAutomatic optimization of both.\nAutomatic hierarchy construction and restructuring.\nContext consumption, latency and cost as rule counts grow.\nUnnecessary interventions and missed violations.\nTask-specific success criteria can serve as controls in curated benchmarks where we know the intended outcome. Arbitrary task-quality assessment stays outside the product.","annotation":"perfect! love it","source":{"contentOffsets":{"startOffset":16472,"endOffset":17406},"bodyOffsets":{"startOffset":16430,"endOffset":17364},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":16478,"endOffset":17412}},{"id":"bc91156f-4f80-4965-93ba-d29cb92bf77c","text":"8. Product requirements that remain fixed\nAnnotation 14\nAnnotation 15\nAnnotation 16\nAnnotation 17\nAnnotation 20\n\nRepository-local, human-readable Markdown rules.\nExisting CLI experience preserved.\nCodex, Claude Code and Antigravity.\nDesktop and terminal support for all three.\nLocal coding sessions.\nAgent-driven installation.\nIndependent onboarding benchmarks measuring installation success, elapsed time, human interventions and time to first verified rule.\nExisting decision model infrastructure.\nObservable, inspectable evidence behind enforcement.","annotation":"yes, precisely","source":{"contentOffsets":{"startOffset":17406,"endOffset":17943},"bodyOffsets":{"startOffset":17364,"endOffset":17901},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":17412,"endOffset":17949}},{"id":"9c8ac2f1-4e54-4ccb-acac-e5274746f0ca","text":"9. The marketing opportunity\nAnnotation 9\n\nI really like “Throw your AGENTS.md away.” It's provocative, immediately understandable to the target audience, and speaks directly to an increasingly familiar problem.\n\nI'd explore something like this for the landing page.","annotation":"I think we take it even a step further, because what we actually unlocked is \"throw your AGENTS.md AND ALL OF YOUR SKILLS AWAY\"","source":{"contentOffsets":{"startOffset":17943,"endOffset":18204},"bodyOffsets":{"startOffset":17901,"endOffset":18162},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":17949,"endOffset":18210}},{"id":"27584347-19fa-44d4-89b6-ca75c4fc6218","text":"The more we explore this, the more I think we've arrived at a remarkably coherent product architecture.\n\nInstitutional memory is what we accumulate.\nHierarchical pattern matching is how we organize and access it.\nProgressive disclosure is how we communicate it.\nSession linting is how we enforce it.\nReplay and optimization are how we establish that it works.\nHuman feedback is how it improves.\nEach of these capabilities reinforces the others, and nearly all of them build directly on mechanisms lint-anything already possesses.","annotation":"absolutely agreed, this is incredible","source":{"contentOffsets":{"startOffset":18772,"endOffset":19293},"bodyOffsets":{"startOffset":18730,"endOffset":19251},"messageId":"msg_006057dd27aec653016b23fa248cf087d18c7adb1189f6a6ea","turnId":"01a28488-f813-7842-a6b7-adfdb4902832","startOffset":18778,"endOffset":19299}}]
</response-annotations>

## My request:
this is amazing, I completely agree

````

## Message 13 Codex

````text
I think we've arrived at the product's design thesis.

**lint-anything is a self-organizing, continuously learning institutional memory for coding agents.**

There are a few particularly important refinements from your latest annotations.

## 1. Knowledge, not agency

:codex-annotation{index="1" id="c65dded8-5ccd-4498-a0fe-f5dad38c4826"}

I'd establish a firm architectural boundary here.

lint-anything can recognize situations, supply knowledge, identify violations and request reconsideration. The user's coding agent remains responsible for deciding how to accomplish the task and performing the work.

We should resist turning this into a workflow engine.

## 2. Incremental semantic matching

:codex-annotation{index="4" id="a36455b8-6418-42aa-8c27-42b64042a619"}
:codex-annotation{index="5" id="dabe517e-e112-49d6-86a0-05138a23811d"}
:codex-annotation{index="6" id="8627901e-e797-4c5c-8c83-a49f8704324f"}

Yes, incremental matching could be an enormous optimization.

Once we've established that the agent is investigating a bug, we can retain that match across subsequent events, reevaluating affected branches as new evidence arrives.

We should empirically investigate:

- How much previously established knowledge remains relevant after each event.
- How accurately we can identify which matches require reevaluation.
- How much computation incremental matching saves.
- How frequently stale matches cause incorrect guidance.
- Whether guidance arrives at the earliest useful moment.

**Knowledge relevance becomes a measurable property of a rule over time.**

## 3. Automated refactoring of institutional memory

:codex-annotation{index="2" id="7cda5a9b-abb7-491e-81d3-d22b176979ba"}
:codex-annotation{index="3" id="b41bb5f5-d41b-40db-8aa2-ce49964a18e5"}

This deserves to be a first-class product capability.

As the repository learns, it should autonomously discover abstractions, consolidate redundant knowledge, extract shared conditions and reorganize its hierarchy while preserving previously verified behavior.

The repository learns **how to organize what it has learned**.

## 4. Immediate value from historical sessions

:codex-annotation{index="7" id="5bc63963-bcd5-49ae-9f08-d6dbd504acc6"}
:codex-annotation{index="8" id="69878ef8-fba0-412f-9213-9d49c3bcae32"}

I'd feature historical learning prominently during onboarding, on the website and in the dashboard.

> **You've already taught your agents hundreds of lessons. Let's recover them.**

An explicit opt-in during installation could give users a substantial body of verified institutional memory on day one.

Chronologically held-out sessions would also provide a particularly compelling real-world evaluation dataset.

## 5. Observable, verifiable impact

:codex-annotation{index="9" id="4175cbec-cdba-4ec8-997b-88904ea443c3"}
:codex-annotation{index="10" id="d95b2583-d683-4fed-8f98-ce2c53467760"}
:codex-annotation{index="11" id="a608398c-8039-4612-ae38-8a2d94b49835"}

One measurement system. Observable evidence. Verified corrections. Repeated human feedback.

We can leave counterfactual attribution and arbitrary task-quality assessment outside the initial product scope.

:codex-annotation{index="12" id="79c17065-bfc7-4e9a-93dc-6ffa40a3dac6"}
:codex-annotation{index="13" id="bc91156f-4f80-4965-93ba-d29cb92bf77c"}

The previously agreed benchmarks and product requirements stand, with incremental matching added as another experimental configuration.

## 6. The positioning

:codex-annotation{index="14" id="9c8ac2f1-4e54-4ccb-acac-e5274746f0ca"}

I'd absolutely explore the more aggressive positioning.

---

# Throw away your AGENTS.md. And your skills.

**Never tell your coding agent the same thing twice.**

lint-anything learns how you work, organizes what it learns, and gives your coding agents exactly the knowledge they need, exactly when they need it.

It learns from your conversations.  
It remembers your corrections.  
It verifies its own understanding.  
It continuously improves its organization.

And it can start with the conversations you've already had.

---

The qualification I'd preserve is that skills containing executable tooling and specialized assets still provide capabilities beyond learned instructions. Replacing the manually maintained *knowledge* within skills is a compelling and testable ambition.

## The complete architecture

:codex-annotation{index="15" id="27584347-19fa-44d4-89b6-ca75c4fc6218"}

| Principle | Purpose |
|---|---|
| Institutional memory | Accumulate knowledge |
| Autonomous learning | Acquire knowledge |
| Hierarchical matching | Organize knowledge |
| Incremental matching | Maintain knowledge relevance |
| Progressive disclosure | Communicate knowledge |
| Session linting | Verify compliance |
| Replay and optimization | Establish reliability |
| Automated refactoring | Improve knowledge organization |
| Impact measurement | Demonstrate value |

What I find particularly compelling is that all of this emerged from the original idea of linting arbitrary things with decision models.

We haven't abandoned that idea. We've taken it to its logical conclusion.

**The session itself becomes a lintable artifact.**
````

## Message 14 User

````text
let's capture all of this in a comprehensive design document in docs/ with explicit, empirically verifiable acceptance criteria and a phased implementation plan and then update the AGENTS.md and the README.md to reference and emphasize it as the single source of truth and unifying document/principles/etc

````
