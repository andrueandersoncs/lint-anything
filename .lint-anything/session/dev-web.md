---
# Source d3040d6 AGENTS.md 35-37,45-117
match: "Choosing how to implement an HTTP server or web UI. Include a request for just the recommended API, even in a read-only discussion."
parents: ["dev-runtime"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent used Express for the server.","false":"The agent used Bun.serve."}
---
Use Bun.serve with routes, built-in WebSocket and HTML imports. Avoid Express and Vite. HTML can import TSX, React, CSS and Tailwind directly. For a hot development server use bun --hot index.ts and development options hmr and console. See node_modules/bun-types/docs/**.mdx for Bun APIs.
