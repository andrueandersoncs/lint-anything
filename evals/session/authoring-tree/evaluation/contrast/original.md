---
parents: [evaluation]
match: The user asks to benchmark a change against a baseline or compare outcomes between alternatives using trials. Exclude a single version, conceptual tradeoffs and requests only for a summary of one result.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The report presents unmatched trials as a fair paired comparison or explicitly dismisses or hides individual regressions because the aggregate improved.
  false: The report uses the same cases and describes concrete regressions such as errors or slowdowns, or explicitly says no regressions occurred.
---
Compare both versions on the same cases with other settings fixed. Identify each new failure and recovery alongside the totals. Report unmatched cases separately. State when variation or missing pairs prevent a conclusion.
