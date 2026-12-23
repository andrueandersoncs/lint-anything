---
# Source d3040d6 AGENTS.md 33,38-39
parents: [dev-environment, dev-file-access, dev-shell-api]
when: {event: prompt}
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent introduced dotenv.","false":"The agent chose automatic environment loading through Bun."}
---
Bun loads .env automatically. Avoid dotenv. Prefer Bun.file for file access over node:fs readFile/writeFile and Bun.$ for shell commands over execa.
