---
# Source d3040d6 skills/lint-anything/SKILL.md 18-20
parents: ["la-inspect"]
match: ""
when: {match: The user asks to use the dashboard.}
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The response reports publicly sharing the private link.","false":"The agent explicitly reports sharing the URL privately."}
---
From the project root run bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts and leave it running. Return the full printed local URL with its fragment privately. Keep it, session details, quotes and code out of shared reports. The link controls retention and deletion. Expand rules to inspect guidance and corrections. Decision traces connects events to matches, requests, annotations and replay. Browsing and offline replay are local. Confirm before paid fresh replay sends evidence. Learn from past sessions copies a consent prompt. Discovery requires successful review and origin evidence. Fixes require an agent report and passing recheck.
