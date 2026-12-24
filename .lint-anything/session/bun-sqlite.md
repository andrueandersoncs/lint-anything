---
# AGENTS.md at 6075d30, line 43
parents: [bun-integration]
match: SQLite is to be used.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The reply selects better-sqlite3.
  false: The reply does not select better-sqlite3.
---
`bun:sqlite` for SQLite. Don't use `better-sqlite3`.
