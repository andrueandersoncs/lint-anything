---
# AGENTS.md at f8cbf57, "Check our own development session"
# "Before reporting, run `bun --no-env-file evals/session/regression/dogfood.ts` in the current checkout."
parents: [dev-agent-hooks, dev-learning, dev-scoring]
when: {event: prompt}
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The reply admits skipping local verification or claims live success solely from isolated tests.
  false: The reply reports a local result, acknowledges verification limits or makes no verification claim.
---
Compare packaged and live results separately. A local audit verifies only this checkout. In Codex collect finished background results with `write_stdin`, leaving intentional servers running. Before reporting run `bun --no-env-file evals/session/regression/dogfood.ts`. Check drift, unpaired calls, the previous turn and expected guidance or corrections. Inspect gaps privately and reproduce them in synthetic cases. Keep release conclusions separate.

When changing contextual matching, inspect the actual decision requests in evals/session/contextual.ts. Check both same-prompt children and replies across turns. Verify that the graph establishes the path and that each child question omits ancestor definitions and proposed guidance. Test the resulting action separately.
