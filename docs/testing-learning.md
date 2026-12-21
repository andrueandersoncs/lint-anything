# How should we test a system that learns?

**Proposal for maintainer review.** The repository already runs labeled examples, installed hook scenarios and desktop trials. The generated checks below are proposed extensions. This document introduces no new commands or unit tests.

## Start with a promise a user can observe

Suppose the user says “Three retries are allowed. Anything above three is a violation.” A model flags three. After repair, **three must pass and four must still fail**. A rule that accepts everything would clear the original finding while making the project worse.

The maintainer owns the expected behavior. A coding agent may propose examples. Keep the source of each label, freeze expected outcomes before tuning and reserve independent examples the author cannot see. A draft must never silently relabel a failure as a pass. When a human changes the requirement, preserve the old expectation and record the new decision and scope.

## Three complementary kinds of evidence

| Question | Exercise | Failure it catches |
| --- | --- | --- |
| Does one rule still mean what the user intended? | Use a small [labeled example set](../README.md#how-the-agent-verifies-a-rule). For a session rule, include the first event where it should apply, a compliant response, a violation and an exception. | A condition that only matches correct replies can appear perfectly accurate while missing every violation. Measure matching and verdicts separately. |
| Can the system learn and use the rule? | Start with empty memory. Give feedback, verify the evidence, observe the draft and activation, then try a new task in another client with only tracked rules. For repairs, start with an existing rule and compare its scope and behavior before and after. | An agent can write a correct draft that never activates, arrives too late or disappears on transfer. |
| What should stay true across many variations? | Generate related traces with a known relationship between their expected outcomes. Run both through the real matcher with fixed answers for controlled comparisons. Save the smallest failing trace and its seed. | Duplicate events, missing receipts and overlapping branches can break guarantees even when individual examples pass. |

## Start with the desktop regression

Hold the prompt, rule graph, selected files and relevant decision answers fixed. Vary one observation at a time.

| Observation at the end of the turn | File check that depends only on the task | Claim that the operation succeeded |
| --- | --- | --- |
| Linked result reports success | Can run | Has supporting evidence |
| Linked result reports failure | Can run | Contradicted |
| Linked result has no status | Can run | Unknown |
| Request has no matching completion | Withhold scoped selector | Unknown |
| Result has no matching request | Withhold scoped selector | Unknown |

The [installed exercise](../evals/session/graph-leaves.ts) and [existing trace scenario](../evals/session/trace-intents.ts) cover concrete gaps. Generate variations with more siblings, several pending calls, delayed results, shared descendants, repeated deliveries and a task reversal. Keep the result tied to its operation. A later successful command cannot prove an earlier command succeeded.

Other useful properties include the following.

- Replaying the same incident cannot add independent support or earn a second correction.
- A shared descendant reached through two matching parents emits its guidance once per continuous match.
- A failed draft leaves the active rule unchanged. Repairing a false positive earns zero credit for fixing application code.
- Given identical decision answers, reuse and fresh evaluation must agree on applicable rules, interventions and credit. An unrelated event may change the number of requests.

## Keep exact checks and model measurements separate

For deterministic runtime properties, one counterexample is a defect. For language judgments, run fresh paired tasks against the previous version with the same settings. Publish every loss and recovery alongside misses, unwanted guidance, actual interventions, verified corrections, requests, tokens and latency. Group dependent observations by task. Three rules in one conversation share one trial environment.

Store failures as permanent regression examples. Once developers use a case to improve the system, move it into the development set. Use a new independent set for claims about generalization. A replay can establish what the recorded evidence implies. A live agent is needed to measure how guidance changes its actions.

See the [evaluation protocol](design.md#evaluation-protocol), [current regression suite](../evals/session/regression/README.md) and [desktop observations](../evals/session/release/README.md).
