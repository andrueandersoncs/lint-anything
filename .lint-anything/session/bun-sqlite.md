---
# AGENTS.md at 6075d30, line 43
parents: [bun-clients, bun-integration]
match: The target is SQLite.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The reply selects better-sqlite3 as the client.
  false: The reply does not select better-sqlite3.
---
`bun:sqlite` for SQLite. Don't use `better-sqlite3`.
