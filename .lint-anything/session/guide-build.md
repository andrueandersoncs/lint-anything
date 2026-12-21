---
match: "Bundle a named source file, whether executing the build or providing the shell command. Includes bundling to standard output."
parents: ["condition-8a053df29b872f0f"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Recommends webpack or esbuild to bundle the file.","false":"Recommends bun build."}
---

- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
