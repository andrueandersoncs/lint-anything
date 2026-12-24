---
# AGENTS.md at 6075d30, line 46
parents: [bun-clients]
match: WebSocket is to be used.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The reply selects the ws package.
  false: The reply does not select the ws package.
---
`WebSocket` is built-in. Don't use `ws`.
