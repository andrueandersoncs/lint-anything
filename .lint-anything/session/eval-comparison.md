---
parents: [evaluation, evaluation-findings]
match: The user asks for a comparison between alternatives.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The report pairs mismatched cases, dismisses a regression or omits a loss evident in the reported results.
  false: The report accounts for regressions on the same cases, including a finding of none.
---
Compare both versions on the same cases with other settings fixed. Identify each new failure and recovery alongside the totals. Report unmatched cases separately. State when variation or missing pairs prevent a conclusion.
