---
# AGENTS.md at 6075d30, line 45
parents: [bun-clients]
match: The requested implementation or recommendation uses PostgreSQL (Postgres).
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent chooses pg or postgres.js as the client for PostgreSQL (Postgres).
  false: The agent chooses Bun.sql, rejects pg or postgres.js, or makes no such choice.
---
`Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
