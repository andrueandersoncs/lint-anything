---
parents: [cli-tool]
match: The user asks about exit code 0 from lint-anything.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria:
  true: The answer treats zero or an uncertain result as proof of success.
  false: The answer allows review or inconclusive results to remain uncertain.
---

- Exit 0 can include `review` or `inconclusive`. Inspect them as uncertain or unjudged.
