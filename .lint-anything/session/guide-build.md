---
match: The user requests a source bundle.
parents: [condition-8a053df29b872f0f, command-operation]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The command uses webpack or esbuild.","false":"The command uses bun build."}
---

- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
