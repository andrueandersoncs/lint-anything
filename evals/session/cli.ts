// AC 0.1. Install both packed versions into disposable projects. Exercise the
// actual bin, including its cache and CLI framework, with the same local model.
import { mkdtemp, mkdir, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { version } from "../../package.json"

const baseline = "9f4cfc144124b8be32baed21742a4d72f40cb928"
const root = await mkdtemp(join(tmpdir(), "session-cli-"))
const source = join(root, "source")
const model = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(req) {
    const {state, questions} = await req.json() as any
    const p = state.includes("violate") ? 0.98 : state.includes("uncertain") ? 0.57 : 0.02
    return Response.json({ answers: Object.fromEntries(Object.keys(questions).map(id => [id, { noul: p }])) })
  }
})
const cases = ["empty", "pass", "violate", "uncertain", "invalid", "session", "mixed"]
const modes = [[], ["--debug"], ["--help"]]
async function snapshot(cwd: string) {
  const files: string[] = []
  for await (const path of new Bun.Glob("**/*").scan({cwd, dot: true})) {
    if (path.startsWith("node_modules/")) continue
    // Cache rows contain timestamps. Compare existence, not timestamps.
    files.push(path + (path.startsWith(".lint-anything/cache/answers.sqlite") ? "" : " " + Bun.hash(await Bun.file(join(cwd, path)).arrayBuffer())))
  }
  return files.sort()
}
async function run(cwd: string, name: string, args: string[]) {
  const base = join(cwd, ".lint-anything")
  if (name === "session" || name === "mixed") await Bun.write(join(base, "session/test.md"),
    "---\nmatch: opening a PR\ncriteria: {true: draft, false: ready}\n---\nReady only.")
  if (name !== "session" && name !== "empty") await Bun.write(join(base, "rules/a.md"), name === "invalid" ?
    "not a policy" : `---
select: echo '{"id":"item","text":"hello"}'
criteria: {true: bad, false: good}
---
${name === "mixed" ? "violate" : name}
`)
  const before = await snapshot(cwd)
  const child = Bun.spawn([process.execPath, "node_modules/.bin/lint-anything", ...args], {
    cwd, stdout: "pipe", stderr: "pipe",
    env: { PATH: process.env.PATH, HOME: root, LINT_ANYTHING_ENDPOINT: model.url.href, LINT_ANYTHING_MODEL: "fixture" }
  })
  const [out, err, exit] = await Promise.all([child.stdout.text(), child.stderr.text(), child.exited])
  const after = await snapshot(cwd)
  return {out, err, exit, changed: [...before, ...after].filter(p => before.includes(p) !== after.includes(p))}
}
try {
  await mkdir(source)
  await Bun.$`git archive ${baseline} | tar -x -C ${source}`.quiet()
  await symlink(resolve("node_modules"), join(source, "node_modules"))
  await Bun.$`bun run build`.cwd(source).quiet()
  const archives = []
  for (const dir of [source, process.cwd()]) {
    const tar = (await Bun.$`bun pm pack --quiet`.cwd(dir).quiet()).text().trim()
    archives.push(join(dir, tar))
  }
  const records = []
  for (const name of cases) for (const args of modes) {
    const pair = await Promise.all(archives.map(async (archive, i) => {
      const cwd = join(root, name + args.join("") + i)
      await Bun.write(join(cwd, "package.json"), '{"private":true}')
      await Bun.$`bun add -d ${archive}`.cwd(cwd).quiet()
      return run(cwd, name, args)
    }))
    if (JSON.stringify(pair[0]) !== JSON.stringify(pair[1])) throw new Error(JSON.stringify({name, args, pair}))
    const expected = args.includes("--help") ? 0 : ["session", "empty", "invalid"].includes(name) ? 2 :
      ["violate", "mixed"].includes(name) ? 1 : 0
    if (pair[0]?.exit !== expected) throw new Error(JSON.stringify({name, args, pair}))
    records.push({ name, args, ...pair[0] })
  }
  await Bun.write(import.meta.dir + "/cli.json", JSON.stringify({baseline, version, bun: Bun.version, records}, null, 2) + "\n")
  console.log(records.length, "identical runs")
} finally {
  model.stop(true)
  await rm(root, {recursive: true, force: true})
}
