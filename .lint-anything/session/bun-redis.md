---
# AGENTS.md at 6075d30, line 44
parents: [bun-clients, bun-integration]
match: Redis is the requested datastore.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The reply selects ioredis as the client.
  false: The reply does not select ioredis.
---
`Bun.redis` for Redis. Don't use `ioredis`.
