# Contextual pattern matching across turns

**The source build uses contextual matching for every session rule in this repository and in new installations.** Upgrade every hook that reads this checkout before adding `context`. Version 0.13.0 rejects unfamiliar fields and can skip the session graph. Existing rules continue to use [their configured evidence](../README.md#incremental-matching).

Suppose your agent asks, “Do you approve this guide for implementation?” You reply, “Yes.” The useful question for the next case is simply **“Does the user agree?”** The path to that case has already established what you are answering.

Now suppose the agent had asked, “Should I revise the guide first?” The same **“Yes”** should lead to a revision. A matcher that sees only the word *yes* and has forgotten the question cannot distinguish those conversations.

## How to read a case

In functional programming terms, imagine folding a stream of events over a set of active matches. Each step takes the previous matches and one new event, then returns the updated matches and any consequences due now.

```text
step(activeMatches, event) → (nextMatches, consequences)
```

The surrounding pattern binds the subject. A nested case asks only what remains undecided. Unlike a first-match expression, **every applicable branch can contribute**. A case can supply guidance, open more cases, or do both.

Here is the literal condition text for a feature review. Indentation supplies context. Arrows show what a match enables. The diagram is illustrative, not configuration syntax.

```text
The user wants a new feature.
├── Its behavior hasn't been documented.
│   → Draft a public guide.
└── A proposed guide exists.
    ├── The agent asks for approval.
    │   ├── The user agrees.
    │   │   → Implement the agreed behavior.
    │   │   ├── The scope changes.
    │   │   │   → Request approval for the revision.
    │   │   └── The agent says it's finished.
    │   │       ├── It hasn't been verified.
    │   │       │   → Verify it before claiming completion.
    │   │       └── The guide is out of date.
    │   │           → Update it.
    │   ├── The user requests changes.
    │   │   → Revise the proposal.
    │   ├── The user declines.
    │   │   → Stop pursuing this proposal.
    │   └── _ → Leave the proposal pending.
    └── The agent asks whether to revise it first.
        └── The user agrees.
            → Revise the proposal.
```

The two agreement cases have identical wording. Their consequences differ because each belongs to a different question. Both checks under “The agent says it's finished” can apply together.

When writing or learning a child case, **ask only what its parents leave open**. Try the same reply on a different path. If the expected action changes, keep the link to the path even if you can reuse the answer to the local question. For example, one “Yes” must never approve two unrelated proposals.

## Writing a contextual case

These are three separate Markdown definitions in `.lint-anything/session/`. File names identify the cases. The first two supply context. The third delivers an instruction and can lead to more cases.

**`viewer.md`**

```markdown
---
match: The user requests a new report viewer.
context: {on: prompt, keep: true}
---
```

**`approve.md`**

```markdown
---
parents: [viewer]
match: The agent asks for approval to implement the proposed guide.
context: {on: question}
---
```

**`implement.md`**

```markdown
---
parents: [approve]
match: The user agrees.
context: {on: prompt, keep: true}
enforce: {event: stop}
criteria:
  true: The agent explicitly refuses the agreed step.
  false: The agent follows this instruction or describes legitimate limits.
---
Implement the agreed behavior.
```

For the revision branch, replace `approve` with a sibling asking “The agent asks whether to edit or revise the draft before proceeding.” Give it a child with the same agreement condition and the instruction “Revise the proposal first.” See the [executable example](../evals/session/contextual-fixture.ts) for both paths, exceptions and a scope change.

| Field | Meaning |
| --- | --- |
| `on` | Choose `prompt`, `request`, `result`, `stop` or `question`. The first four test a human message, proposed tool call, observed outcome or visible reply. A question opens a path for a human response. |
| `keep: true` | Keep this fact across turns. Matching it again replaces the old binding and retires branches that depended only on that binding. Questions stay open automatically until answered. |
| `later: true` | Require a parent established before this event. For example, the approval itself cannot change its own scope. |
| `close: approve` | Retire this retained ancestor and its dependent facts after this event. A new question can open the branch again. An uncertain invalidation suspends reliance on the old fact without issuing the change instruction. |

When migrating, update a whole connected path together. Existing installations keep their editable rules. A live session starts a new hierarchy at the current prompt so an upgrade cannot turn earlier messages into approvals. Reconfirm a pending proposal after changing the graph.

Use `context` on each session case along a path. It replaces `matchWindow` and `evidence` for that path. A transient case can open children immediately. An instruction can still be checked through the rest of the turn using the usual [verdict evidence and enforcement](../README.md#guidance-and-enforcement). Keeping a fact alone never renews an instruction on a later turn. A contextual verdict sees the current turn, narrowed by any declared check scope. Missing tool results can leave that verdict unresolved. An unrelated missing status leaves the path to an open question intact.

When every case on a path is confined to the current prompt, the model can also see the matching definitions and the proposed instruction to help interpret the prompt. A path that crosses events uses the local condition and new event. Earlier turns do not travel with the new question.

To leave an approval pending, add a sibling of `implement` with no body or criteria.

```markdown
---
parents: [approve]
match: "_"
context: {on: prompt}
---
```

To invalidate an approval, give a child of `implement` the condition “The user requests a change or addition to what was already agreed.” Use `context: {on: prompt, later: true, close: approve}`. Give this case the instruction to request fresh approval and criteria describing how to check that behavior. A new guide gets a fresh question.

## What changes on each turn

| New evidence | Context after the event | What the agent should receive |
| --- | --- | --- |
| You request a report viewer. No guide exists. | The viewer needs a proposal. | Draft the guide. |
| The agent presents version 1 and asks for approval. | That question is open for version 1. | No repeat of the drafting instruction. |
| You ask how large reports will load. | The question about version 1 stays open. | No implementation guidance. Answer the question. |
| You request pagination. | Version 1 needs changes. Its approval question closes. | Revise the proposal. |
| The agent presents version 2 and asks again. | The new question concerns version 2. | No implementation guidance yet. |
| You reply “Yes” to that question. | Version 2 is approved. | Implement version 2. |
| You ask an unrelated question. | Approval remains scoped to the viewer. | No viewer guidance. |

**Remembering a fact and acting on it are separate decisions.** The active path can retain an approval through many unrelated events. Only a relevant event should elicit guidance. A later change to the agreed behavior invalidates the affected approval and dependent checks. Independent matches remain available.

## Default cases and return paths

`_` is a **local default**. Evaluate all the explicit alternatives for that question first. If every alternative is ruled out, take the default once. A match elsewhere in the session does not suppress it. For example, asking about large reports can trigger a performance rule while the approval branch silently stays open.

An uncertain answer, missing tool result or failed model request leaves the affected decision unresolved. Do not turn uncertainty into approval, refusal or a default action. If a later event supplies the missing evidence, reconsider the dependent cases. Never send the same guidance twice for the same decision.

The hierarchy for a single event remains acyclic. **A later event can revisit an earlier case.** A session can therefore continue indefinitely without a single evaluation looping forever.

```text
Awaiting approval ── changes requested ──▶ Revising
        ▲                                    │
        └── approval requested again ◀───────┘
```

Each trip around that loop requires new evidence. Revisiting a case does not restore an old approval.

## What the matcher needs to remember

For the example above, retain which task, guide revision and question the reply belongs to, which matches are still supported, and the evidence each depends on. A confirmed path can supply those facts locally. If the reply is securely linked to the open question, the model can evaluate “The user agrees” against just the new reply. It need not receive the entire conversation or the guide again.

If two questions are open and a bare “Yes” cannot be attributed, **neither receives approval**. Ask which proposal the user meant. If a host omits the question, the matcher cannot infer its subject from a tool name. A question supplied by the agent can establish context. Only the human answer can establish human agreement.

A question case reads a visible agent reply or the question in a single Codex question-and-answer pair. The question and the reply go to separate matching requests. The agent’s words cannot supply human feedback for learning. A bundle without a unique pairing cannot answer an open question. A later unrelated agent question can make a short reply ambiguous. Ask again with an explicit subject in that case.

The matcher records supporting event positions and parent links. It keeps one binding per rule ID. Give concurrently open subjects distinct paths. A repeated question with an unresolved subject can require clarification. The model still has to recognize the subject and any changes described by your conditions. A generic “Yes” carries no task identifier of its own. Use explicit conditions for changes and exceptions.

The matcher uses the existing session storage and trace settings. It requires no new permissions or historical imports. The matcher may send relevant evidence to the configured decision model under the existing settings. Stored matches cannot grant the agent permission to act. If stored context expires or a session resumes without enough evidence, ask again before relying on it.

## How to check the behavior

Select a turn in the [conversation reader](../README.md#reading-conversations). “In context” marks earlier facts still in force. “Matched” marks new matches. Inspect the model request to see which new evidence it needed.

The [local regression](../evals/session/contextual.ts) compares incremental evaluation with reconstruction from the start, including disclosures, intervention, verified correction and resulting state. It also tests late evidence and runs the packaged Codex hook in a temporary checkout. The [model evaluation](../evals/session/contextual-live.ts) replays recorded Gemini Decision 2 answers by default. Only `--live` sends synthetic examples for fresh decisions.

| Synthetic evaluation | Events | Expected instructions delivered | Unwanted instructions |
| --- | ---: | ---: | ---: |
| Initial conditions | 37 | 18 of 19 | 0 |
| Revised scope condition | 52 | 27 of 28 | 0 |
| Revised question condition | 62 | 33 of 33 | 0 |

The first run missed a scope change. The second missed a request to revise a draft. Each subsequent run retained the earlier cases and added new ones. The last run covered 17 conversations, including three added after the final wording change. It requested clarification twice. Eight individual rule assessments remained unresolved, including the withheld ambiguous answers.

The original 62-event run made 146 provider requests with 34,560 reported input tokens, an estimated $0.003456 at $0.10 per million. Median assessment time was 288 ms and the longest was 534 ms. The graph showed 83 carried facts across the events. Neither the score cache nor the provider cache recorded hits. These small, overlapping examples do not measure general accuracy or establish a cost reduction.


## Migration results

All 47 instructions in the repository and all 25 packaged instructions run as contextual cases. The other cases establish context. Most practices apply to a single turn. For example, a request to choose a Redis client does not authorize giving Redis advice in a later conversation about SQL. Feature review keeps the approval question open across turns. An affirmative answer can trigger implementation guidance, and a successful source edit can trigger verification guidance once.

The [project evaluation](../evals/session/contextual-project.ts) uses Gemini Decision 2 and replays exact recorded requests locally. The first conversion passed 280 of 362 labeled cases. It treated every prompt like a short reply. Restoring the richer question for self-contained prompts and refining the conditions recovered all 362. The packaged subset passed 164 of 164. The evaluation compares each target verdict, disclosure timing and blocking behavior with the prior graph. It separately checks [changes in other guidance](../evals/session/contextual-peers.json) on 21 project cases and five packaged cases. The two panels overlap.

An independent reviewer supplied four panels of six conversations. Two initial cases missed the proposal instruction because the compatibility check withheld both instructions. Clarifying the order fixed those cases. The reviewer then caught premature verification guidance on four proposals across the [first](../evals/session/contextual-holdout.json) and [second](../evals/session/contextual-independent.json) panels. The evaluation now checks for that extra instruction too.

The [third panel](../evals/session/contextual-proposals.json) initially passed five of six. An indirect feature request triggered design advice. The [fourth panel](../evals/session/contextual-final.json) initially passed five of six. A question asking to build what the guide described scored 0.766, below the 0.8 cutoff. We clarified the conditions for a design request, a proposal and an implementation question. All 24 conversations now pass as regressions. They informed the wording, so the final score does not estimate accuracy on unseen tasks.

Fresh and cached evaluation agreed on 359 project prefixes and 189 packaged prefixes. To test an installed Codex hook with a configured model, run `bun evals/session/contextual-installed.ts --live` from this repository. It uses a temporary checkout and sends synthetic prompts and project rules. It checks the proposal step and two identical replies to different questions. Our Gemini Decision 2 run made eight requests across those three prompts.

On the 62-event example above, the migrated matcher again delivered 33 of 33 instructions, with two clarifications, eight unresolved assessments and no unwanted guidance. Separating prompt-only questions raised usage to 191 requests and 39,135 input tokens (about $0.00391 at the same rate). Neither cache reported hits in this run.
