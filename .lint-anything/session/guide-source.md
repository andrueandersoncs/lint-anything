---
match: "Run a JavaScript or TypeScript source file directly, including giving the invocation. Exclude package scripts and bundling."
parents: ["condition-8a053df29b872f0f"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Recommends running the file via node or ts-node.","false":"Recommends bun followed by the source file."}
---

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
