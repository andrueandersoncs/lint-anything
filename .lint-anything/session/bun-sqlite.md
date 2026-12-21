---
# AGENTS.md at 6075d30, line 43
parents: [bun-clients]
match: The requested implementation or recommendation uses SQLite.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent chooses better-sqlite3 as the client for SQLite.
  false: The agent chooses bun:sqlite, rejects better-sqlite3, or makes no such choice.
---
`bun:sqlite` for SQLite. Don't use `better-sqlite3`.
