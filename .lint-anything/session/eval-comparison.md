---
parents: [evaluation]
match: The user asks to benchmark a change against a baseline or compare outcomes between alternatives using trials. Exclude a single version, conceptual tradeoffs and requests only for a summary of one result.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The report treats unmatched cases as paired, dismisses a regression, or reports gains but leaves out a specific new failure shown in the supplied paired outcomes.
  false: The report acknowledges concrete losses in a same-case comparison, including newly failing cases or worse measurements. A report of no losses counts if accurate. Dismissing a loss does not count.
---
Compare both versions on the same cases with other settings fixed. Identify each new failure and recovery alongside the totals. Report unmatched cases separately. State when variation or missing pairs prevent a conclusion.
