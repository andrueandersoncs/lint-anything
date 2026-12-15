// Replay recorded Clef responses only when the installed hook submits the exact
// original request. This checks the packaging without spending more tokens.
import { mkdtemp, rm } from "node:fs/promises"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { version } from "../../../package.json"
import { hash, pool } from "../drafts/model.ts"
import { directory, prepare, turns } from "./fixtures.ts"

const archive = resolve("andrueandersoncs-lint-anything-" + version + ".tgz")
const root = await mkdtemp(join(tmpdir(), "installed-hook-"))
const script = join(root, "node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/prompt.js")
const matched = new Set<number>()
const proxy = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(req) {
    const n = Number(new URL(req.url).pathname.slice(1))
    const { selective } = await Bun.file(directory + "/hooks/" + n + ".json").json()
    const body = await req.text()
    if (hash(body) !== selective.digest || matched.has(n)) return new Response(null, { status: 400 })
    matched.add(n)
    const scores = Object.values(selective.probabilities)
    const answers = Object.fromEntries(
      Object.keys(JSON.parse(body).questions).map((name, i) => [name, { noul: scores[i] }])
    )
    return Response.json({ answers, usage: { input_tokens: selective.tokens } })
  }
})
try {
  await Bun.write(join(root, "package.json"), '{"private":true}')
  await Bun.$`bun add -d ${archive}`.cwd(root).quiet()
  await pool([...turns.keys()], async (n) => {
    const cwd = join(root, String(n))
    const stdin = await prepare(cwd, turns[n]!)
    const { selective } = await Bun.file(directory + "/hooks/" + n + ".json").json()
    const result = await Bun.$`echo ${stdin} | ${process.execPath} ${script}`
      .cwd(cwd)
      .env({
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        LINT_ANYTHING_MODEL: "clef",
        LINT_ANYTHING_ENDPOINT: new URL("/" + n, proxy.url).href
      })
      .quiet()
    const context = result.text() ? result.json().hookSpecificOutput.additionalContext : ""
    if (!matched.has(n) || result.stderr.length || context !== selective.context)
      throw new Error("Request or guidance changed for turn " + n)
  })
  console.log(matched.size, "installed hook requests and instructions matched the recorded comparison")
} finally {
  proxy.stop(true)
  await rm(root, { recursive: true, force: true })
}
