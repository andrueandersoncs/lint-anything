---
match: The user wants to run a source file directly.
parents: [condition-8a053df29b872f0f, command-operation]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Recommends running the file via node or ts-node.","false":"Recommends bun followed by the source file."}
---

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
