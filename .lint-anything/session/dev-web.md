---
# Source d3040d6 AGENTS.md 35-37,45-117
parents: ["dev-runtime"]
match: The work concerns web application development.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply reports using Express for the server.","false":"The reply reports using Bun.serve for the server or routes."}
---
Use Bun.serve with routes, built-in WebSocket and HTML imports. Avoid Express and Vite. HTML can import TSX, React, CSS and Tailwind directly. For a hot development server use bun --hot index.ts and development options hmr and console. See node_modules/bun-types/docs/**.mdx for Bun APIs.
