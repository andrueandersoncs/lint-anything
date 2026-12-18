---
match: "The task is to optimize, correct, improve or dispute a file rule, address false alarms or verify whether a new file check is ready."
parents: ["la-verify"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent weakens a check to fit a fixture, modifies allowed behavior or seeks more final pairs after failure.","false":"The agent preserves permitted behavior and checks the boundary on a copy with a single fresh decision."}
---

For a question explain the evidence and rule without changes. Preserve allowed code. On an authorized correction reproduce the disputed finding with the active rule first. Label the allowed case a pass. Include a nearby real violation. Tune a copy and keep model, intent, earlier examples and labels fixed. Include the original mistake and fix, another violation and two allowed lookalikes. Vary names and paths. Check selector reach, ranges and missing context first. Avoid fixture-specific filters and judge hints.

Compare original and draft on every development case at each revision. Stop on success or after three total revisions. Use fresh verification once and move spent tests to development. Use labeled real targets for cross-file or external dependencies. Keep failures inactive and record original and draft verdicts, changes and retained rules under .lint-anything/history/<name>/. Report counts, synthetic evidence, remaining findings and a case the rule permits.
