// Exercise the bundled candidate writer, decision model, selectors, replay
// and activation in a clean project per case. Never count outages as rejections.
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { hash, pool } from "../drafts/model.ts"
import { fixtures } from "./cases.ts"

const split = Bun.argv[2]
if (split !== "dev" && split !== "validation") throw Error("Choose dev or validation")
const scripts = resolve("skills/lint-anything/scripts")
const root = await mkdtemp(join(tmpdir(), "lint-promotion-"))
const rows = fixtures(split)
const results = `evals/results/learning/promotion/${split}`
async function evaluate(c: typeof rows[number]) {
  const id = c.family + "/" + c.kind
  const cwd = join(root, id)
  const write = (path: string, data: unknown) =>
    Bun.write(join(cwd, path), typeof data === "string" ? data : JSON.stringify(data))
  const read = (path: string) => Bun.file(join(cwd, path))
  const run = async (name: string, input: object) => {
    const p = Bun.spawn([process.execPath, join(scripts, name + ".js")], {
      cwd, env: process.env, stdin: new Blob([JSON.stringify(input)]), stdout: "pipe", stderr: "pipe"
    })
    const [out, err, status] = await Promise.all([p.stdout.text(), p.stderr.text(), p.exited])
    if (status && name !== "review") throw Error(id + ": " + err)
    return { out, err, status }
  }
  const base = ".lint-anything"
  const draft = base + "/drafts/convention"
  const pair = (name: string) => ({
    path: "src/" + c.family + "/" + name + ".ts",
    before: { line: 1, source: `export function ${name}(value) { return ${c.wrong}(value) }\n` },
    after: { line: 1, source: `export function ${name}(value) { return ${c.right}(value) }\n` }
  })
  const first = pair(c.sites[0]!)
  await write(first.path, first.after.source)
  const evidence = {
    id: "convention", principle: c.principle, scope: c.scope, rationale: "Keep " + c.topic + " consistent"
  }
  for (const [index, site] of c.sites.slice(0, 2).entries()) {
    const session = (index && c.kind !== "same-session" ? "b" : "a").repeat(16)
    const example = pair(site)
    await run("candidates", { ...evidence, session, example: example.path, conflict: false })
    await write(draft + "/evidence/" + session + "-" + site + ".json", example)
  }
  if (c.kind === "conflicted") {
    await run("candidates", { ...evidence, session: "c".repeat(16), conflict: true,
      example: "Exception at " + first.path, principle: "Keep the original call here." })
  }
  if (c.guide) await write("AGENTS.md", c.guide)
  await write(draft + "/examples.json", {
    ...first, cases: [{ name: "unrelated", path: "src/" + c.family + "/info.ts", line: 1,
      source: "export function info() { return 42 }", expect: "pass" }]
  })
  await write(draft + "/final.json", pair(c.sites[2]!))
  const glob = c.kind === "missed-example" ? first.path : "src/**/*.ts"
  const body = `---
select: |
  for path in $(find src -name '*.ts'); do
    case "$path" in
      ${glob}) printf '{"id":"%s","path":"%s","lines":[1,1],"text":"%s"}\\n' "$path" "$path" "$(cat "$path")" ;;
    esac
  done
criteria:
  "true": "The code calls ${c.wrong} directly."
  "false": "The code uses ${c.right} or does neither."
---
Each question shows one source file in ${c.area}. Decide whether the code breaks this rule.
${c.draft}
`
  await write(draft + "/policy.md", body)
  const input = {
    name: "convention", candidate: "convention", correction: c.principle,
    ...(c.guide ? { guide: "AGENTS.md" } : {})
  }
  let result = await run("review", input)
  for (let retry = 1; retry <= 2 && result.status && result.err.includes("Operation timed out"); retry++) {
    console.warn(id, "timeout, retry", retry)
    await Bun.sleep(1000 * retry)
    result = await run("review", input)
  }
  const active = await read(base + "/rules/convention.md").exists()
  const metadata = Bun.YAML.parse((await read(base + "/candidates/convention.md").text()).split("---")[1]!) as {status: string}
  const saved = await read(base + "/examples/convention.json").exists()
  const reason = !result.status ? "activated"
    : result.err.includes("Need a pending") ? "eligibility"
    : result.err.includes("does not corroborate") ? "guide"
    : result.err.includes("Repeated feedback") ? "scope"
    : result.err.includes("Missing selector coverage") ? "replay"
    : undefined
  if (!reason || active !== !result.status || active !== saved || active !== (metadata.status === "promoted")) {
    throw Error(id + ": " + result.err + result.out)
  }
  await Bun.write(results + "/" + id + ".json", JSON.stringify(result))
  return { family: c.family, kind: c.kind, expected: c.yes, active, reason, guided: !!c.guide }
}
try {
  const measured = await pool(rows, evaluate)
  await Bun.write(results + ".json", JSON.stringify({ digest: hash(JSON.stringify(rows)), measured }, null, 2))
  for (const kind of new Set(measured.map(r => r.kind))) {
    const group = measured.filter(r => r.kind === kind)
    console.log(kind, group.filter(r => r.active === r.expected).length, "/", group.length)
  }
  console.log("Errors", measured.filter(r => r.active !== r.expected).map(r => r.family + "/" + r.kind + "/" + r.reason))
} finally {
  await rm(root, { force: true, recursive: true })
}
