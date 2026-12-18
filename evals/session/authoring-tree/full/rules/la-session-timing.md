---
parents: [la-session]
match: The user wants a session rule about the order of steps, prerequisites, tool proposals, specific targets, linked corrections, success claims or enforcement guards. Include drafting from a newly identified ordering requirement.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The draft or report requires evidence of a mandatory prerequisite in the guard, hiding the violation when the prerequisite is skipped.
  false: The draft or report checks the later action even when the mandatory earlier step is missing.
---
If A must succeed before B, match the request for B immediately. Check at B even if A never happened. Put A only in both verdict criteria. For a claim use enforce: {event: stop}. For proposed tools use an all guard with request, exact tool and specific recorded target, e.g. {"all":[{"event":"request"},{"tool":"Edit"},{"operation":"edit file src/routes.ts"}]}. Check what the host actually retains. A reduced git add cannot establish which file was staged.

Each enforce node has one key. Combine nonempty all or any arrays, up to 32 nodes and eight levels. Use event for kind, tool or operation for exact values, success for a boolean result, match for a condition on that event. Use after only for conditional relevance, e.g. a report required only following failure. It tests a strictly earlier event this turn. Nest after to go further back.

An unmet or uncertain guard withholds new findings while preserving guidance and descendants. Prompts stay pending. A linked correction may pass outside the guard only with confirmed compliance and resolution of the original intervention. Test missing, failed, reversed and successful prerequisites, other targets, unrelated operations, failed retries and successful corrections on development and fresh traces.
