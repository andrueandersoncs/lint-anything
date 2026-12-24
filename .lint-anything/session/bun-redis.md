---
# AGENTS.md at 6075d30, line 44
parents: [bun-integration]
match: Redis is to be used.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The reply selects ioredis as the client.
  false: The reply does not select ioredis.
---
`Bun.redis` for Redis. Don't use `ioredis`.
