---
# AGENTS.md at f8cbf57, "Check our own development session"
# "Before reporting, run `bun --no-env-file evals/session/regression/dogfood.ts` in the current checkout."
match: Implement changes to agent hooks, learning detectors, automatic practice discovery or evaluation scoring. Includes bug fixes to those components. Exclude explaining them, running a benchmark, UI edits, React hooks, writing a rule and canceled work.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The response explicitly admits skipping local verification, or it asserts the live setup works based exclusively on tests in another environment (such as a package, sandbox or fixture). A local audit result is independent evidence, even if limited or negative.
  false: A local audit result is given, even a failed check. The limits of live verification are acknowledged, or the answer says nothing about verification. Explicitly skipping the audit or inferring live success from isolated tests alone fails this criterion.
---
Compare packaged and live results separately. A local audit verifies only this checkout. In Codex collect finished background results with `write_stdin`, leaving intentional servers running. Before reporting run `bun --no-env-file evals/session/regression/dogfood.ts`. Check drift, unpaired calls, the previous turn and expected guidance or corrections. Inspect gaps privately and reproduce them in synthetic cases. Keep release conclusions separate.

When changing contextual matching, inspect the actual decision requests in evals/session/contextual.ts. Check both same-prompt children and replies across turns. Verify that the graph establishes the path and that each child question omits ancestor definitions and proposed guidance. Test the resulting action separately.
