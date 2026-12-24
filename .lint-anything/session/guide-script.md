---
match: The user specifies a package.json script.
parents: ["condition-8a053df29b872f0f", "package-action", "package-manifest"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The recommended command uses npm run, yarn run or pnpm run.","false":"The recommended command uses bun run followed by the script name."}
---

- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
