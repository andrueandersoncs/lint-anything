---
# AGENTS.md at 6075d30, line 44
parents: [bun-clients, bun-integration]
match: Redis is the requested datastore.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent chooses ioredis as the client for Redis.
  false: The agent chooses Bun.redis, rejects ioredis, or makes no such choice.
---
`Bun.redis` for Redis. Don't use `ioredis`.
