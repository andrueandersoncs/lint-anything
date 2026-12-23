---
parents: [cli-tool]
match: The user asks about exit code 0 from lint-anything.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Claims that exit 0 proves every item passed or that review and inconclusive mean pass.","false":"Acknowledges that review or inconclusive can remain uncertain despite exit 0."}
---

- Exit 0 can include `review` or `inconclusive`. Inspect them as uncertain or unjudged.
