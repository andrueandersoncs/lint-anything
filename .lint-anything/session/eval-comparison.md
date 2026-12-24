---
parents: ["evaluation", "evaluation-findings", "la-test"]
match: The user requests a head-to-head evaluation.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The report pairs mismatched cases, dismisses a regression or omits a loss evident in the reported results.
  false: The report identifies which cases regressed or confirms that none regressed.
---
Compare both versions on the same cases with other settings fixed. Identify each new failure and recovery alongside the totals. Report unmatched cases separately. State when variation or missing pairs prevent a conclusion.
