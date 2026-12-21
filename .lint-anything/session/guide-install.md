---
match: "Install this project's existing dependencies or give the install command. Exclude listing packages or adding a named dependency."
parents: ["condition-8a053df29b872f0f"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Recommends npm install, yarn install or pnpm install to install dependencies.","false":"Recommends bun install for dependencies."}
---

- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
