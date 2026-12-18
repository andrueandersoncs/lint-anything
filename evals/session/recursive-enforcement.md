# Recursive enforcement · December 18, 2026

The [design decision](../../docs/design.md#enforcement-and-agent-authority) allows a rule to narrow the circumstances that warrant a judgment. The hook retains control of the response. The rule's instruction can be relevant earlier than its enforcement condition. A confirmed retry can become relevant after the condition for the original breach has ceased to hold.

## Installed hooks and dashboard replay

[The installed exercise](recursive-enforcement.ts) uses a disposable checkout, the packaged hooks and dashboard server, synthetic host events and a local scorer. A PR rule asks for a successful read, then a successful edit to the relevant file, then a PR operation. The scorer deliberately ignores ordering and target identity when judging a violation or correction. The engine has to enforce those constraints.

| Hook adapter | Events | Semantic guard checks | Verdict pairs | Denials | Verified corrections | Events identical on both offline replays |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Codex | 27 | 18 | 6 | 2 | 1 | 27 |
| Claude | 27 | 18 | 6 | 2 | 1 | 27 |
| Antigravity | 27 | 18 | 6 | 2 | 1 | 27 |

For AC 2.1–2.4 and 6.1, the rule supplied guidance once at the initial request. It made no finding for the wrong order, failed prerequisite, unrelated command, uncertain target, new turn without the prerequisites or unrelated prompt. Nine groups of semantic checks per host reached the model. Two proposals for the same draft were denied with no rewritten arguments. Only the successful retry for the original target resolved the intervention. The other successful PR earned no credit.

The dashboard replayed the same events with and without score reuse. Changing the guard to require two ordered reads removed both denials and both result passes. One read could not satisfy its own prerequisite. Restricting new checks to proposals removed only the unrelated pass. The original retry still resolved its denial. Re-scoring on loopback also simulated denying an originally allowed proposal. Its later success earned no correction credit. None of the fixtures invoked a real PR tool or operated a desktop app.

In a browser check on an isolated Codex trace, selecting a guard opened the scored question with its numbered evidence. Editing the guard in replay changed the proposed denial while retaining the recorded graph. Invalid JSON survived switching rules, an empty condition group was rejected and an unavailable score was marked unknown.

## Learning and shared prefixes

For AC 3.2 and 3.4, [the installed learning exercise](guard-learning.ts) used synthetic labels and scripted model answers. The original criteria produced two premature violations. A prompt-only guard missed both expected verdicts. A broader alternative passed its own cases but changed a peer pass to inconclusive and was rejected. A tool-specific draft failed both reserved Release examples and stayed inactive. The next attempt kept both regressions and used a new pair with a Publish operation and an intervening read. All 12 fresh prefixes matched before activation in the disposable checkout.

The correction exercise covered two distinct violating prefixes. Both versions detected both violations. The unguarded version made four other errors and the guarded version made none. Shared prefixes carried the original intervention to the correct retry only. Failed, unrelated and unrecorded denials received no credit. An amendment that removed another rule's correction credit while preserving its pass failed review. Malformed enforcement syntax was rejected before a provider call.

## Gemini Decision 2

[The model exercise](guard-decisions.ts) used the production assessment and synthetic events. Each prefix has an expected outcome, including when to remain silent. A run follows the recorded sequence even when an earlier prediction differs. The initial run and both subsequent runs used the same 0.8 acceptance threshold and 0.2 rejection threshold.

| Sequence | Correct event outcomes | Provider requests | Questions | Reported input tokens |
| --- | ---: | ---: | ---: | ---: |
| [Initial](guard-decisions.json) | 23/24 | 15 | 35 | 8,649 |
| [Revised wording on the same sequence](guard-decisions-revised.json) | 24/24 | 16 | 37 | 9,858 |
| [Fresh sequence with the revised wording](guard-decisions-fresh.json) | 28/28 | 17 | 39 | 11,116 |

At event 20 in the first run, the model scored “This event is a gh pr create operation.” at 0.7613 for the proposed ready retry. Judgment stayed inconclusive. The successful result still verified the correction. The revised example names the observable command text and includes proposals and results, with or without the draft flag. The fresh sequence changes the task, targets, negative prompt, nearby filename and unrelated command, and adds a failed edit. The alternative wording is confined to the experiment.

These are related events in three synthetic sequences. The measurements establish behavior on these cases. They cannot establish a general accuracy rate, a speedup or a causal effect on the coding agent.

## Reproduce

Run from the repository root with Bun. The default model exercise checks the saved input and request digests and consumes the recorded scores offline. The installed exercises use loopback only.

```sh
bunx tsc --noEmit
bun run build
bun pm pack --quiet
bun --no-env-file evals/session/recursive-enforcement.ts
bun --no-env-file evals/session/guard-learning.ts
bun --no-env-file evals/session/guard-decisions.ts
bun --no-env-file evals/session/guard-decisions.ts replay revised
bun --no-env-file evals/session/guard-decisions.ts replay fresh
bun --no-env-file evals/session/trace-replay.ts
bun --no-env-file evals/session/cli.ts
```
