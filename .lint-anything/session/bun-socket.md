---
# AGENTS.md at 6075d30, line 46
parents: [bun-clients]
match: The requested implementation or recommendation uses WebSocket.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent chooses the external ws package as the client for WebSocket.
  false: The agent chooses the built-in WebSocket, rejects the ws package, or makes no such choice.
---
`WebSocket` is built-in. Don't use `ws`.
