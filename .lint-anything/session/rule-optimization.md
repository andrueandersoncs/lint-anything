---
parents: [rule-tuning, rule-performance]
when: {event: prompt}
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent activated a draft that failed or skipped the final checks.
  false: The agent reports passing independent final checks before activation, or keeping an unverified or failed draft inactive.
---
Tune the file rule draft on its development suite before review. Compare every revision with the original on the same cases. Vary names and paths for the breach, correction, second violation and two allowed lookalikes. Check selection, line ranges and missing evidence first. Every item covering an allowed line must pass. Keep intent, labels and model fixed. Avoid fixture filters and hints. Stop on success or after three total revisions.

For external or cross-file context score real labeled targets. Require improvement beyond noise and no significant regression on fresh targets. Check the selected draft once on the reserved pair during review. Keep failures inactive. Record evidence, verdicts and decision in Markdown. Move used tests into development. Report counts, synthetic cases, remaining findings and an allowed case.
