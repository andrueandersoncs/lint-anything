---
match: "The user specifically asks how to invoke a package binary with a one-off command. Asking to perform a project task is insufficient."
parents: ["condition-8a053df29b872f0f"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Recommends npx for the package executable.","false":"Recommends bunx for the package executable."}
---

- Use `bunx <package> <command>` instead of `npx <package> <command>`
