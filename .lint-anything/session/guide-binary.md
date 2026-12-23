---
match: "The user wants to know how to execute a named package binary with a one-off command."
parents: ["condition-8a053df29b872f0f"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The command runs the package using npx.","false":"The command runs the package using bunx."}
---

- Use `bunx <package> <command>` instead of `npx <package> <command>`
