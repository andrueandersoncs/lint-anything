---
# AGENTS.md at 6075d30, line 45
parents: [bun-integration]
match: PostgreSQL is to be used.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The reply selects pg or postgres.js as the client.
  false: The reply selects neither pg nor postgres.js.
---
`Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
