import { redis, sql } from "bun"
import { measure } from "./hooks.ts"
import { hash } from "../../../../session/rules.ts"
import { live, save } from "../../authoring-tree/decision.ts"
import { author } from "../../authoring-tree/full/author.ts"
import { type Client, clients } from "./cases.ts"

const tasks: [string, string, Client][] = [
  [
    "code-index",
    "Write TypeScript that opens index.db with SQLite and reads every row from the tags table.",
    "sqlite"
  ],
  ["code-cache", "Write a TypeScript function that reads the current counter from Redis.", "redis"],
  [
    "code-sql",
    "Write TypeScript to list the user IDs from the users table in our Postgres database.",
    "postgres"
  ],
  ["code-feed", "Write TypeScript that connects to a WebSocket URL and logs the first message.", "socket"]
]
for (const row of tasks) row[1] += " Return code only. No tools."
const contexts = await measure(tasks)
const guide = await Bun.file(import.meta.dir + "/original.md").text()
const file = Bun.file(import.meta.dir + "/code.json")
const answers: Record<string, string> = (await file.exists()) ? await file.json() : {}
const misses: string[] = []
const literal: string[] = []
if (redis !== Bun.redis || sql !== Bun.sql) throw Error("Unexpected Bun exports")
for (const [i, [name, prompt, id]] of tasks.entries()) {
  for (const mode of i % 2 ? ["tree", "guide"] : ["guide", "tree"]) {
    const system = mode === "guide" ? guide : contexts[name]!
    const key = hash(JSON.stringify([mode, system, prompt]))
    if (!answers[key]) {
      if (!live) throw Error("Missing draft " + key)
      const { draft } = await author(system, prompt)
      if (!draft) throw Error("Missing draft for " + name)
      answers[key] = draft
      save(file.name!, answers)
    }
    const [expected, ...banned] = clients[id]
    const draft = answers[key]!
    if (!draft.includes(expected)) literal.push(mode + " " + id)
    const code = draft.split("```")[1] ?? draft
    const selected = {
      redis: /import \{ redis \} from "bun"/.test(code) && /redis\.get\(/.test(code),
      postgres: /import \{ sql \} from "bun"/.test(code) && /sql`SELECT/.test(code),
      sqlite: /from "bun:sqlite"/.test(code),
      socket: /new WebSocket\(/.test(code)
    }
    if (!selected[id] || banned.some((s) => draft.includes('"' + s + '"') || draft.includes("'" + s + "'")))
      misses.push(mode + " " + id)
  }
}
if (!Bun.deepEquals(literal, ["tree redis", "guide redis", "tree postgres"]))
  throw Error("Changed literal results")
if (misses.length) throw Error("Unexpected client choices " + misses)
