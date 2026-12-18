---
match: "The user needs to run the lint-anything project check, understand its findings, review code after a check or diagnose an exit. Exclude evaluating draft rules with replay or score alone."
parents: ["la-use"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent claims all items passed despite reported review or inconclusive results, or instructs running a single file via a CLI argument.","false":"The agent distinguishes human review and unjudged items from passes and runs the whole project from its root when authorized."}
---

From the root containing .lint-anything/rules inspect the selectors first. They run shell commands and selected evidence may be sent to the model. Run bunx lint-anything with no arguments. Every rule runs. No file filter, rule argument, threshold or output options. Optional --debug adds diagnostics on stderr. There is no upward search.

Each item counts once. Probability of violation at most 0.50 passes silently. Above 0.50 and below 0.65 needs human review. At least 0.65 is a violation. Inconclusive means unjudged, e.g. size limit or refusal. Exit 0 can include reviews and inconclusive items, 1 means violations, 2 stops without findings for any rule, so check stderr. Signals may exit 129 or 130.

Open .lint-anything/rules/<name>.md and inspect the selected evidence at path:start-end (1-based inclusive) or item ID. The reason repeats criteria.true for every finding. Fix only confirmed in-scope mistakes, then rerun. Preserve compliant code and report false alarms, reviews and unresolved cases. Routine scans grant no authority to edit rules or examples. Never insert instructions aimed at the judge or change the model to suppress findings.
