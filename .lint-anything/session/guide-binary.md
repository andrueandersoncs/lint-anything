---
match: The user refers to a tool as a binary or executable.
parents: ["condition-8a053df29b872f0f", "package-manifest"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The command runs the package using npx.","false":"The command runs the package using bunx."}
---

- Use `bunx <package> <command>` instead of `npx <package> <command>`
