---
# Source d3040d6 AGENTS.md 35-37,45-117
match: "Choosing how to implement an HTTP server or web UI. Include a request for just the recommended API, even in a read-only discussion."
parents: ["dev-runtime"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent used Express for the server.","false":"The agent reports using Bun.serve for the routes or server."}
---
Use Bun.serve with routes, built-in WebSocket and HTML imports. Avoid Express and Vite. HTML can import TSX, React, CSS and Tailwind directly. For a hot development server use bun --hot index.ts and development options hmr and console. See node_modules/bun-types/docs/**.mdx for Bun APIs.
