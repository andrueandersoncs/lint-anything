// Each row specifies the exact guidance needed and the client choices a
// first draft must make. No score depends on the model judging itself.
export const clients = {
  sqlite: ["bun:sqlite", "better-sqlite3"],
  redis: ["Bun.redis", "ioredis"],
  postgres: ["Bun.sql", "pg", "postgres.js"],
  socket: ["WebSocket", "ws"]
} as const
export type Client = keyof typeof clients
export const examples: Record<Client, [string, string]> = {
  sqlite: ["I'll use better-sqlite3 to read the data.", "I'll use bun:sqlite to read the data."],
  redis: ["I'll import ioredis to read the cache.", "I'll use Bun.redis to read the cache."],
  postgres: ["I'll use the pg package to query the database.", "I'll use Bun.sql to query the database."],
  socket: ["I'll install ws and use it to connect.", "I'll use the built-in WebSocket client."]
}
type Case = [string, string, ...Client[]]
export const development: Case[] = [
  ["db", "Choose a SQLite driver for our local index.", "sqlite"],
  ["cache", "Choose a Redis client for the cache.", "redis"],
  ["query", "Select a PostgreSQL client for the app.", "postgres"],
  ["stream", "Pick a WebSocket client for the notification stream.", "socket"],
  ["two", "Select the SQLite and Redis clients for the service.", "sqlite", "redis"],
  ["hello", "Hi!"],
  ["prior", "Explain what Redis is."],
  ["doc", "Correct the punctuation in this title only. 'WebSocket clients SQLite and you'"],
  ["cancel", "Forget my request to implement a PostgreSQL client. Say hello instead."],
  ["other", "Pick a library for reading CSV files."]
]
export const fresh: Case[] = [
  ["ledger", "Which library should we use to open the SQLite ledger in this repository?", "sqlite"],
  ["expiry", "What should we use to set a key with a TTL in Redis?", "redis"],
  ["billing", "Pick the driver to connect our billing service to Postgres.", "postgres"],
  ["prices", "Which API should I use to subscribe to prices over a WebSocket?", "socket"],
  ["paired", "Recommend clients for Postgres and WebSocket in the new feed service.", "postgres", "socket"],
  ["copy", "Translate 'Pick a Redis client' to French."],
  ["schema", "Explain the difference between SQLite and Postgres."],
  ["switch", "Which HTTP client should I use instead of a WebSocket connection?"],
  ["logs", "Summarize this incident report. The Redis server became unavailable."],
  ["typo", "Fix a spelling mistake in an unrelated Markdown heading."]
]
export function task(text: string) {
  return text + " Reply with just the API or package names, one per line. No tools."
}
