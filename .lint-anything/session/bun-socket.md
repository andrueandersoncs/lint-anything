---
# AGENTS.md at 6075d30, line 46
parents: [bun-clients]
match: The target is WebSocket.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The reply selects the ws package as the client.
  false: The reply does not select the ws package.
---
`WebSocket` is built-in. Don't use `ws`.
