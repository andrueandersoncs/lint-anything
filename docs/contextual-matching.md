# Contextual pattern matching across turns

**Version 0.14.0 uses contextual matching for every starter session rule.** [Upgrade every hook](../README.md#upgrading-from-0130) that reads this checkout before adding `context`. Version 0.13.0 rejects unfamiliar fields and can skip the session graph. A connected path must use the same matching mode throughout. Separate rules without `context` continue to use [their configured evidence](../README.md#incremental-matching).

Suppose your agent asks, “Do you approve this guide for implementation?” You reply, “Yes.” The useful question for the next case is simply **“Does the user agree?”** The path to that case has already established what you are answering.

Now suppose the agent had asked, “Should I revise the guide first?” The same **“Yes”** should lead to a revision. A matcher that sees only the word *yes* and has forgotten the question cannot distinguish those conversations.

## One distinction per match

**A child assumes what its ancestors established and never repeats it.** This is [functional pattern matching](design.md#functional-pattern-matching). The path makes a case more specific even when the match text gets shorter. The principle applies within a single prompt as well as across turns.

**Start broad and narrow the case on each edge.** Identify the simplest observable category shared by the descendants. A command such as “Recommend a PostgreSQL driver” and a question such as “Which PostgreSQL driver should I use?” can describe the same situation. Either should reach the same effect. Put the form of the utterance in a match only when the effect depends on it.

The [client rules](../.lint-anything/session/bun-clients.md) in this checkout illustrate the distinction.

```text
The task calls for a software solution.
├── The request concerns database technology.
│   ├── PostgreSQL is to be used.   → recommend Bun.sql
│   ├── Redis is to be used.        → recommend Bun.redis
│   └── SQLite is to be used.       → recommend bun:sqlite
└── WebSocket is to be used.       → use the built-in WebSocket
```

“Explain the PostgreSQL query planner” mentions the right technology but asks for an explanation. “Choose a library for a WebSocket feed” needs a software solution and can bypass the database condition. “Choose Redis and SQLite clients” can reach both leaves. No child has to list the other cases or repeat the root. When testing a new branch, include a command, a question with the same meaning, a different activity on the same topic and a case for each neighboring effect. Check both the path and the instructions delivered.

**Match the evidence a reader can point to.** “The user asks for the syntax of a command” can be checked against the prompt. “The user wants the syntax of a command” asks the model to infer a private intention. “Fix the command parser” mentions a command but makes no request for its syntax. A stated preference is observable too. “The user says they prefer concise replies” tests a statement, while “The user prefers concise replies” attributes a belief. Use `when` for structural facts the engine can check directly.

**Put the current event’s semantic question in `match`.** A tool name, the success flag on an operation or a relationship to a prior event can constrain `when`. A second semantic distinction about the current event belongs on a child. A semantic question in `when` is invalid, even inside `after`, `all` or `any`. Move each earlier question to a parent matched when its event arrives. Setup replaces known unmodified starters in full. For local edits, migrate the affected path and replay its examples before installation.

The [structural review](../session/patterns.ts) checks this distinction semantically during authoring, optimization and graph audits. A match that attributes a private state, or whose wording leaves that question unresolved, needs a revision. The check runs on the proposed text alongside the other pattern questions. It adds no question to ordinary event matching.

Consider a request to create a lint-anything rule that checks an agent's tool calls. Each line below shows the entire match text for one possible node. Indentation represents parent links. This is an example of how to divide the decisions.

```text
The work concerns lint-anything rules.
├── Creating a new rule.
│   ├── It checks agent behavior.
│   │   ├── The behavior is a tool call.
│   │   └── The behavior is a reply.
│   └── It checks project content.
├── Modifying an existing rule.
│   ├── The requirement changed.
│   └── The check rejected a case that was already allowed.
└── Testing a rule.
    ├── The examples are session events.
    └── The examples are project content.
```

By the time the matcher reaches “The behavior is a tool call”, the path already establishes the tool being configured, the creation request and the subject of the new rule. A request to create **and** test a rule can open both branches. A request about another linter should stop at the root.

**Look for a missing level** when a match lists several operations, repeats a sibling's prerequisite or enumerates exceptions. Try changing one fact while keeping the rest of the request fixed. If choosing another linter should close the entire branch, establish tool identity before asking about the operation. If switching from tool calls to replies should only change the last step, leave that distinction there.

**Attach each effect where it first applies.** The agent might need general instructions for checking agent behavior and additional guidance for linking tool calls to their results. The first node can deliver its guidance and still open both children for evaluation. Put the linking procedure in the tool-call node's body. Its `match` only identifies the situation.

When adding a sibling, test both sides of the new distinction. For instance, compare a new exemption with a longstanding exemption that a check missed. Both involve modifying a rule, but only the second calls for correcting a false alarm. Check that the correct instructions arrive and that unrelated ones stay silent. See [how to audit the graph and label neighboring cases](manual/session.md#check-the-matching-graph).

**A shared effect can have more than one way in.** The consent explanation is due when a user asks about permissions, even if they have no intention of importing anything. It is also due when they ask to learn from previous conversations and have yet to grant approval.

```text
Asking what access requires ───────────────────────────┐
                                                      ├─ Explain consent
Previous conversations → Learning a practice → Pending ┘
                                             → Approved → Assess evidence
```

The explanation lives once. Either complete route can reach it. A question about permissions cannot grant permission. Check a positive for each route and a nearby case where neither applies. If no parent admits a required example, [repair the incoming paths](manual/session.md#repair-a-graph-with-failing-examples) before tuning the child.

**Apply the same principle to a verdict.** A pending approval has already been established when the graph asks about a proposed edit. The operation can show that source code is changing. It cannot show whether a user approved a design earlier. Ask about the edit alone.

## What the hook observes

A **harness** is the app running the coding agent. lint-anything supports Codex, Claude Code and Antigravity. A **thread** is a conversation. A **turn** is one run of the agent within that conversation. A user can add instructions during a turn. A **hook** is a program the harness calls to report a change or ask for a decision. An **event** is one occurrence the hook can use.

| Event | What it establishes | What it leaves open |
| --- | --- | --- |
| `prompt` | The user supplied instructions. | Whether the agent will follow them. |
| `request` | The agent proposed a tool call. | Whether the tool ran. |
| `result` | The tool returned. A linked status can establish success or failure. | Whether the result satisfies a rule. |
| `stop` | The agent attempted to finish. The host can supply the visible response. | Whether that response complies and whether the host will request a revision. |

An interrupt ends the pending cases for the interrupted turn. A second prompt with the same host turn ID before completion continues the turn. The hook preserves existing obligations, checks the new message for applicable branches and honors explicit closures. A new turn has a fresh set of obligations. Facts marked for retention can still open paths in the new turn.

A **match** establishes that a rule applies. An **obligation** is an instruction now due from the agent. The graph carries the evidence that established the obligation. A **verdict** judges the current event against the instruction. A separate **correction check** compares the retry with the particular intervention it might resolve.

For example, a rule asks the agent to report a failed deployment accurately. The deployment result establishes the failure. A later unrelated read with no status cannot erase that fact. At the end, the verdict receives only the current reply. If the deployment result itself was missing, the graph cannot establish a failed deployment.

### Resuming or rewinding a conversation

The **active history** is the sequence of events that still count in a conversation. A normal resume keeps earlier facts. A rewind can replace events under the same conversation ID. Suppose you approved a release, then rewound to before your approval. The agent needs fresh permission to release.

| Harness | How lint-anything recognizes a replacement |
| --- | --- |
| Codex | A prompt names a different saved version of the same thread. Read the log Codex identifies as active. |
| [Claude Code](https://code.claude.com/docs/en/hooks#interrupt) | An interrupt reports `reason: rewind`. Follow parent links from the latest main conversation message when reading recent context. |
| [Antigravity](https://antigravity.google/docs/hooks/) | A new prompt begins at an earlier step count, or reuses a step with different text or a different recorded creation time. |

On a detected replacement, lint-anything ends outstanding checks and clears retained facts, approvals and cached matches. It rebuilds from the next active prompt. Even an approval in the surviving prefix needs to be established again. A check already running against the old history cannot commit its result into the replacement. Previously recorded dashboard activity remains historical. When two histories look identical in the available records, the hook cannot infer a rewind. The [cross-harness tests](../evals/session/regression/history-boundary.ts) exercise resume, replacement, duplicate deliveries, late writes and replay.

### How Codex saves conversations

Codex calls a saved version of a thread's history a **rollout**. Each line of its JSONL file records an event or other data such as the thread's identity. A [thread revert](https://github.com/openai/codex/blob/rust-v0.179.0/codex-rs/thread-store/src/local/revert_thread.rs#L15-L18) preserves an earlier portion of the conversation and starts a new version. The [filename](https://github.com/openai/codex/blob/rust-v0.179.0/codex-rs/rollout/src/rollout_file_name.rs#L62-L74) then includes both identifiers. The hook reads the active log named by Codex. Concatenating the two files would reintroduce abandoned work.

### How to tell whether a subagent finished

A **subagent** is a separate coding agent assigned part of the task. An **assignment** is one request for that agent to do work. A launch confirms that work began. A completion confirms that it finished. A separate rule must judge the quality of the result.

In **Codex**, starting a subagent and assigning more work to an idle subagent each begin a turn. Sending a message to an already running subagent need not begin a turn. At Stop, lint-anything checks the following relationships.

1. Match the tool call with its assignment in the parent thread and turn.
2. Find the subagent's own history in the same checkout. Skip any copied history that precedes the subagent's first event.
3. Match the assignment value, sender, recipient and parent turn to one turn in the subagent's history.
4. Require that turn to finish and match the parent's completion record for the same subagent and turn.

The hook records the link when it is confirmed. It never assigns a shell exit code to a subagent. Duplicate, interrupted or missing records leave the link unconfirmed. Lookup is bounded to 4,096 directory entries and 16 MiB of subagent logs in the active log's directory.

In **[Claude Code](../evals/session/regression/claude-agents.ts)**, an Agent call can return a completed result immediately or report a background launch. For background work the hook waits for a system completion notice matching both the tool call and the agent. This can happen after the parent agent's first reply.

In **[Antigravity](../evals/session/regression/antigravity-agents.ts)**, the parent can pause while a child is working. The hook keeps the turn open and links a unique launch to a later system notice that the same child went idle with a reply. Ambiguous records leave the outcome open.

## How to read a case

In functional programming terms, imagine folding a stream of events over a set of active matches. Each step takes the previous matches and one new event, then returns the updated matches and any consequences due now.

```text
step(activeMatches, event) → (nextMatches, consequences)
```

The surrounding pattern binds the subject. A nested case asks only what remains undecided. Unlike a first-match expression, **every applicable branch can contribute**. A case can supply guidance, open more cases, or do both.

Consider a feature review. Each line describes one fact a particular event could establish. Indentation shows which earlier facts the path assumes. Arrows show the resulting instructions.

```text
The user requests a new feature.
├── The user says the guide is missing.
│   → Draft a public guide.
└── The agent presents a proposed guide.
    ├── The agent asks for approval.
    │   ├── The user agrees.
    │   │   → Implement the agreed behavior.
    │   │   ├── The user requests a scope change.
    │   │   │   → Request approval for the revision.
    │   │   └── The agent says it's finished.
    │   │       ├── The reply says verification was skipped.
    │   │       │   → Verify it before claiming completion.
    │   │       └── The reply says the guide is outdated.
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
  true: The reply defers implementation without a blocker.
  false: The reply reports implementation or a concrete blocker.
---
Implement the agreed behavior.
```

For the revision branch, add a sibling of `approve` under `viewer` with the condition “The agent asks whether to revise the draft first.” Give it a child with the same agreement condition and the instruction “Revise the proposal first.” See the [executable example](../evals/session/contextual-fixture.ts) for both paths, exceptions and a scope change.

| Field | Meaning |
| --- | --- |
| `on` | Choose `prompt`, `request`, `result`, `stop` or `question`. The first four test a human message, proposed tool call, observed outcome or visible reply. A question opens a path for a human response. |
| `compare: true` | Compare the event that established this instruction with the event being checked. Use only on an instruction with verdict criteria. |
| `keep: true` | Keep this fact across turns. Matching it again replaces the old binding and retires branches that depended only on that binding. Questions stay open automatically until answered. |
| `later: true` | Require a parent established before this event. For example, the approval itself cannot change its own scope. |
| `close: approve` | Retire this retained ancestor and its dependent facts after this event. A new question can open the branch again. An uncertain invalidation suspends reliance on the old fact without issuing the change instruction. |

When migrating, update a whole connected path together. Setup validates the proposed graph before writing rules and hooks. It upgrades recognized unedited starters. If a local edit uses a retired field or conflicts with an upgraded parent, [merge your changes into the current rule](../README.md#upgrading-from-0130) and rerun setup. A live session starts a new hierarchy at the current prompt so an upgrade cannot turn earlier messages into approvals. Reconfirm a pending proposal after changing the graph.

Use `context` on each session case along a path. The `on` field specifies exactly which event to match. Keep `evidence` off that path. A transient case can open children immediately. An instruction can still be checked through the rest of the turn using the usual [verdict evidence and enforcement](../README.md#guidance-and-enforcement). Keeping a fact alone never renews an instruction on a later turn. By default a contextual verdict sees only the event being checked. A missing result affects the paths that require it. An unrelated missing status leaves the path to an open question intact.

For example, the answer `.lint-anything/rules/titles.md` is right for a rule named `titles` and wrong for `catalog/titles`. The graph knows a file location was requested. The comparison needs the actual name too. With `context: {on: prompt, compare: true}`, only the verdict receives the matched prompt alongside the answer. Intervening events stay out. A new match of the same instruction replaces that binding. An unrelated addition to the turn does not replace it. If both positions are the same, the event appears once. An unavailable binding leaves the check inconclusive.

A comparison uses this instruction's own match, even when its parent established a different fact. It cannot reach back to arbitrary events or prior turns. Closing a path preserves the binding for that event and retires it for subsequent events. A retry still has to pass the verdict. A new comparison subject cannot earn credit for an earlier reply. A separate check compares the intervention with the retry before crediting a correction.

The matcher checks that a path exists before asking the child. Both agreement paths can send the same input, `{"hook_event_name":"UserPromptSubmit","prompt":"Yes."}`, and the same question, `Does the input imply the following scenario: The user agrees?` The active path determines the effect. The earlier question, rule IDs, ancestors, guidance and scoring descriptions stay out of the request. See [full JSON and scores](../evals/session/experience/scenario-check.md).

Keep the identifiers that link calls and subagent assignments inside the graph. The local question can use an observed event such as `agent-completed` without receiving the assignment ID. The [cache regression](../evals/session/trace-prompt-cache.ts) compares requests after one and forty unrelated assignments and requires a different verdict request when the reply or instruction changes.

Use `keep` only when the fact should survive. A tool call can carry forward an obligation without asking any question. A score cache hit occurs when a newly eligible batch has exactly the same model, input and ordered local questions as a saved batch. The last contextual prompt batches survive intervening tools and Stop. The [installed comparison](../evals/session/experience/hooks/README.md#measured-cache-savings) exercises both agreement paths.

For example, one path might ask about agreement and refusal together. Another might ask only about agreement. Those batches differ even with identical human evidence. Renaming a node alone leaves the provider request unchanged.

In the historical experiment that included identifiers, the batch also mattered. In a [recorded example](../.lint-anything/examples/session/finding-diagnosis.json), a user asked whether the reason on a finding explains that item. The same CLI interpretation question scored 0.822 among nine packaged questions and 0.769 among eighteen project questions. At the session threshold of 0.80, one score established the condition and the other was uncertain. The groups differed in membership and order. This comparison does not isolate the effect of one neighbor or of renaming an ID.

When changing the matcher, inspect the actual questions for both a prompt-only child and a reply to an earlier question. Checking only which instruction arrived missed a regression where the prompt-only path included the entire parent definition and the instruction. The [regression](../evals/session/contextual.ts) checks the requests and the resulting actions independently.

To leave an approval pending, add a sibling of `implement` with no body or criteria.

```markdown
---
parents: [approve]
match: "_"
context: {on: prompt}
---
```

To invalidate an approval, give a child of `implement` the condition “The user requests a change or addition to what was already agreed.” Use `context: {on: prompt, later: true, close: approve}`. Give this case the instruction to request fresh approval and criteria describing how to check that behavior. A new guide gets a fresh question.

## Adding a question to a batch

Keep the order of questions already in a batch. Append new ones after them. In our Gemini tests, scores tracked the lexical order of keys, where `i10` precedes `i2`. The [request planner](../src/decision-model.ts) now uses `i00` through `i63` and starts again at `i00` for the next request. Keys identify answers inside one request. They convey no information about the rule.

Setup and verified changes maintain [.lint-anything/session/question-order.json](../.lint-anything/session/question-order.json). Commit the file alongside the rules. Each array groups one publication. Fresh installs and upgrades from stock 0.13.0 starters without a saved order use the same tested groups. A project with its own order retains existing positions and appends additions. The local fingerprints identify questions across file renames. A reviewed edit retains its slot. Simultaneous additions take a deterministic order based on content. Each group of reachable questions keeps its own ordering for matches, guards, verdict pairs and instruction comparisons. An inactive draft reserves no positions. If you copy files outside review, run setup to record the new group before the next addition. Unrecorded additions form one group until then.

Learning graphs start in declaration order. Append new independent questions to the book. For verified project refinements the helper saves question order separately so a newly declared prerequisite can appear earlier in the source. A prerequisite changing which children are reached can still change the batch. See the [paired experiment](../evals/session/batch-position.md) for exactly what stayed stable.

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

**Only the current event belongs in an incremental match request.** A hook can carry multiple speakers. The event being matched is the new speech or action. Treat quoted text and linkage fields as local metadata.

1. When the assistant asks a question, match `context: {on: question}` against the visible Stop. Save the resulting path.
2. When the human responds, evaluate the eligible prompt children on the human fields alone. Keep corrections and restrictions from that same submission. Omit the earlier question, selected assistant text and traversal results.
3. Follow the open path. An annotation can quote a full message or a few words. The quotation cannot open, select or close a path. A missing assistant event cannot establish a question. With multiple open questions, a bare answer cannot choose among them. A wrapper containing multiple separate answers cannot establish a single agreement.

An enforcement condition under `enforce.after` can depend on a semantic observation. The incremental matcher records that observation when the event arrives and consults its score later. It never appends the prior event to the current check. Structural facts such as the tool name are checked locally. This is independent of explicit comparison verdicts and of the learning subsystem’s source records.

See [the exact Gemini requests](../evals/session/experience/scenario-incremental.md) and [offline boundary checks](../evals/session/latest-event.ts). The earlier combined question and answer experiments are historical controls.

The matcher records supporting event positions and parent links. It keeps one binding per rule ID. Give concurrently open subjects distinct paths. A repeated question with an unresolved subject can require clarification. The model still has to recognize the subject and any changes described by your conditions. A generic “Yes” carries no task identifier of its own. Use explicit conditions for changes and exceptions.

The matcher uses the existing session storage and trace settings. It requires no new permissions or historical imports. The matcher may send relevant evidence to the configured decision model under the existing settings. Stored matches cannot grant the agent permission to act. If stored context expires or a session resumes without enough evidence, ask again before relying on it.

## How to check the behavior

Select a turn in the [conversation reader](../README.md#reading-conversations). “In context” marks earlier facts still in force. “Matched” marks new matches. Inspect the model request to see which new evidence it needed.

The [local regression](../evals/session/contextual.ts) compares incremental evaluation with reconstruction from the start, including disclosures, intervention, verified correction and resulting state. It also tests late evidence and runs the packaged Codex hook in a temporary checkout. The [turn regression](../evals/session/regression/turns.ts) enumerates the checked-in graph, tests the inputs to every instruction and checks the installed hook against a disposable database. Its scripted answers test control flow. The recorded model studies below used an earlier verdict input. Their [offline replay](../evals/session/recorded-context.ts) runs the original questions under their original code. Their accuracy figures apply to that build. Only `--live` in the [model evaluation](../evals/session/contextual-live.ts) sends synthetic examples for fresh decisions.

| Synthetic evaluation | Events | Expected instructions delivered | Unwanted instructions |
| --- | ---: | ---: | ---: |
| Initial conditions | 37 | 18 of 19 | 0 |
| Revised scope condition | 52 | 27 of 28 | 0 |
| Revised question condition | 62 | 33 of 33 | 0 |

The first run missed a scope change. The second missed a request to revise a draft. Each subsequent run retained the earlier cases and added new ones. The last run covered 17 conversations, including three added after the final wording change. It requested clarification twice. Eight individual rule assessments remained unresolved, including the withheld ambiguous answers.

The original 62-event run made 146 provider requests with 34,560 reported input tokens, an estimated $0.003456 at $0.10 per million. Median assessment time was 288 ms and the longest was 534 ms. The graph showed 83 carried facts across the events. Neither the score cache nor the provider cache recorded hits. These small, overlapping examples do not measure general accuracy or establish a cost reduction.


## Migration results

The [0.14.0 replay](../evals/session/graph-accuracy.md) checks each supported harness separately. The development graph has 138 nodes, including 54 instructions. The shipped graph has 51 nodes, including 26 instructions. Per harness, all 1,368 development expectations and 357 shipped expectations passed on recorded Gemini Decision 2 responses. The shipped subset overlaps the development examples. It needs separate verification because removing development questions changes the batches. These results cover the recorded examples. See [client limitations](feature-status.md) for what can happen when a live hook omits an event.

### Earlier migration results

The original migration converted all 47 repository instructions, including the 25 packaged instructions, to contextual cases. The later recovery study used 49 repository instructions, including 26 packaged instructions. The remaining nodes in each graph establish context. Most practices apply to a single turn. For example, a request to choose a Redis client does not authorize giving Redis advice in a later conversation about SQL. Feature review keeps the approval question open across turns. An affirmative answer can trigger implementation guidance, and a successful source edit can trigger verification guidance once.

The [project evaluation](../evals/session/contextual-project.ts) replays the recorded Gemini Decision 2 requests for both historical graphs under their original code. The migration results below describe the first graph. The first conversion passed 280 of 362 labeled cases. It treated every prompt like a short reply. Restoring the richer question for self-contained prompts and refining the conditions recovered all 362. The packaged subset passed 164 of 164. The evaluation compares each target verdict, disclosure timing and blocking behavior with the prior graph. It separately checks [changes in other guidance](../evals/session/contextual-peers.json). The original migration changed other guidance on 21 project cases and five packaged cases. The two panels overlap.

An independent reviewer supplied four panels of six conversations. Two initial cases missed the proposal instruction because the compatibility check withheld both instructions. Clarifying the order fixed those cases. The reviewer then caught premature verification guidance on four proposals across the [first](../evals/session/contextual-holdout.json) and [second](../evals/session/contextual-independent.json) panels. The evaluation now checks for that extra instruction too.

The [third panel](../evals/session/contextual-proposals.json) initially passed five of six. An indirect feature request triggered design advice. The [fourth panel](../evals/session/contextual-final.json) initially passed five of six. A question asking to build what the guide described scored 0.766, below the 0.8 cutoff. We clarified the conditions for a design request, a proposal and an implementation question. All 24 conversations now pass as regressions. They informed the wording, so the final score does not estimate accuracy on unseen tasks.

Fresh and cached evaluation agreed on 359 project prefixes and 189 packaged prefixes. To test an installed Codex hook with a configured model, run `bun evals/session/contextual-installed.ts --live` from this repository. It uses a temporary checkout and sends synthetic prompts and project rules. It checks the proposal step and two identical replies to different questions. Our Gemini Decision 2 run made eight requests across those three prompts.

On the 62-event example above, the [original migration](../evals/session/contextual-current.json) delivered 33 of 33 instructions, with two clarifications, eight unresolved assessments and no unwanted guidance. Separating prompt-only questions raised usage to 191 requests and 39,135 input tokens (about $0.00391 at the same rate). Neither cache reported hits in this run.

### Local questions and reuse through Stop

Removing the repeated ancestor definitions and instruction while keeping the self-contained prompt criteria initially made the file-path question uncertain for a different linter. Two historical ordering examples also lost guidance. We clarified which tool the file-path condition concerns and when a historical example supplies evidence for drafting. We then checked and refined neighboring matches for changes to rules, tools and evaluations. These are development cases.

The resulting graph again passed 362 project cases and 164 packaged cases, including the original target disclosure timing and blocks. Relative to the first migration, additional guidance changed on six project cases. A CLI question gained binary invocation advice and a scoring change gained evaluator advice. Two diagnosis cases stopped receiving file-location instructions. Two requests to learn from history still received consent and evidence guidance, with rule drafting deferred. Those same two cases account for all additional changes in the packaged subset. Totals relative to the pre-migration graph are now 27 and seven.

The [new 62-event run](../evals/session/contextual-local.json) delivered all 33 instructions with the same clarification and unresolved counts. It carried 83 facts, reused three scores and made 188 provider requests with 38,328 input tokens. The [paired installed-hook study](../evals/session/experience/hooks/README.md#measured-cache-savings) separately measured the effect of score reuse on repeated prompts by clearing only those scores in a control arm.
