---
match: The user asks to run a source file directly.
parents: [condition-8a053df29b872f0f, command-operation]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The recommended command runs the file with node or ts-node.","false":"The recommended command runs the file directly with bun."}
---

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
