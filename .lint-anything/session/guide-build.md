---
match: The user asks to bundle source code.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria:
  true: The command invokes esbuild or webpack.
  false: The command uses bun build.
---

- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
