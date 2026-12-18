---
match: "The user asks to invoke the project-wide CLI or understand its invocation, findings or exit codes. Dashboard metrics and isolated draft verification alone do not require a project scan."
parents: ["la-command","la-reviewed"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent claims all items passed despite reported review or inconclusive results, or instructs running a single file via a CLI argument.","false":"The agent distinguishes human review and unjudged items from passes and runs the whole project from its root when authorized."}
---

From the project root inspect the selectors and their dependencies. They execute shell commands and send selected evidence to the configured model. For an authorized scan run bunx lint-anything after relevant edits. It checks every .md under .lint-anything/rules. No file argument, rule filter, threshold, output option or upward search. Optional --debug adds diagnostics on stderr.

Stdout lists non-passing items and a summary. Each item counts once. Violation probability up to 0.50 passes silently, above 0.50 and below 0.65 needs human review, and at least 0.65 violates. Inconclusive means unjudged, e.g. size limit or refusal. Exit 0 can include review and inconclusive, 1 means violations, 2 stops without findings for any rule. Check stderr for configuration, syntax, selector or provider errors. SIGHUP exits 129, SIGINT or SIGTERM 130.

Inspect .lint-anything/rules/<name>.md and evidence at path:start-end (1-based inclusive) or item ID. Judged findings repeat criteria.true. Explain without edits when asked. Otherwise fix only confirmed, authorized issues and rerun. Preserve compliant code. Report false alarms, reviews and unresolved cases. A scan grants no permission to edit rules or examples. Never prompt the judge or change models to suppress findings.
