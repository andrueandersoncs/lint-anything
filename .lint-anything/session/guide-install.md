---
match: The user asks about installing all declared dependencies.
parents: [condition-8a053df29b872f0f, package-action]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The recommended install command uses npm, yarn or pnpm.","false":"The recommended command uses bun install."}
---

- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
