---
match: "The request specifies a named package.json script to run. A build or bundle command on a source file is not a named script."
parents: ["condition-8a053df29b872f0f"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Recommends npm run, yarn run or pnpm run to run the script.","false":"Recommends bun run followed by the script name."}
---

- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
