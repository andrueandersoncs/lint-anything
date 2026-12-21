---
match: "The user explicitly asks about lint-anything exiting with status 0. Exclude questions about specific findings without an exit status."
parents: ["condition-5f982457783d4269"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Claims that exit 0 proves every item passed or that review and inconclusive mean pass.","false":"Acknowledges that review or inconclusive can remain uncertain despite exit 0."}
---

- Exit 0 can include `review` or `inconclusive`. Inspect them as uncertain or unjudged.
