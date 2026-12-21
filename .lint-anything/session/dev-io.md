---
# Source d3040d6 AGENTS.md 33,38-39
match: "Choosing how to load environment variables, access files or execute shell commands from JS or TS. Include asking how to do it without editing files."
parents: ["dev-runtime"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent introduced dotenv.","false":"The agent chose automatic environment loading through Bun."}
---
Bun loads .env automatically. Avoid dotenv. Prefer Bun.file for file access over node:fs readFile/writeFile and Bun.$ for shell commands over execa.
