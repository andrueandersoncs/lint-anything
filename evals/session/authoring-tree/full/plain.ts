// Repeat all cells with the frozen instructions and no JSON requirement.
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { header } from "../../../../session/assessment.ts"
import { hash } from "../../../../session/rules.ts"
import { screened } from "../../../../session/privacy.ts"
import { live, save } from "../decision.ts"
import { shuffle } from "../continuity/compare.ts"
import { corpus } from "./install.ts"
import { tasks } from "./holdout.ts"
import type { Answer } from "./run.ts"

const file = (name: string) => join(import.meta.dir, name + ".json")
const originalRows: Answer[] = await Bun.file(file("authors")).json()
const routes = await Bun.file(file("deliveries")).json()
const directory = join(import.meta.dir, "../../../../skills/lint-anything")
const names = ["SKILL.md"]
for (const folder of ["references", "examples"]) {
  for (const name of (await readdir(join(directory, folder))).sort()) {
    if (/\.(md|json)$/.test(name)) names.push(join(folder, name))
  }
}
const original = (await Promise.all(names.map(async name =>
  name + "\n" + await Bun.file(join(directory, name)).text()))).join("\n")
const leaves = (await corpus()).filter(r => r.body)
const contract = 'Answer the actual request with a concrete plan in at most 180 words. Do not run tools. Use $skill for the installed lint-anything skill directory in all commands. Do not print credentials, URLs, handles, at signs or code fences. Do not describe the source of instructions. '
const model = "claude-sonnet-5-5"
const { HOME, PATH, USER, LOGNAME, TMPDIR, SHELL, LANG } = process.env
const env = { HOME, PATH, USER, LOGNAME, TMPDIR, SHELL, LANG, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1" }
async function author(system: string, prompt: string) {
  const cwd = await mkdtemp(join(tmpdir(), "lint-plan-"))
  const start = performance.now()
  try {
    const p = Bun.spawn(["claude","-p","--model",model,"--restricted","--tools","","--setting-sources","project",
      "--disable-slash-commands","--strict-mcp-config","--no-session-persistence","--system-prompt",system,
      "--output-format","json","--max-budget-usd","0.30",prompt],
      {cwd,env,stdin:"ignore",stdout:"pipe",stderr:"ignore",timeout:45000})
    const [raw, code] = await Promise.all([p.stdout.text(),p.exited])
    const parsed = JSON.parse(raw || "{}")
    const last = Array.isArray(parsed) ? parsed.at(-1) : parsed
    const output = String(last?.result ?? "").trim()
      .replaceAll("node_modules/@andrueandersoncs/lint-anything/skills/lint-anything","$skill")
      .replaceAll("node_modules/@andrueandersoncs/lint-anything","$skill/../..")
      .replaceAll("@andrueandersoncs/lint-anything","<lint-anything package>")
    const failure = code || last?.is_error || !(model in (last?.modelUsage ?? {})) ? "host" :
      !screened(output.replaceAll("```",""), 6000) ? "screen" : undefined
    const usage = last?.usage
    return {draft:failure?"":output, failure, model, cost:last?.total_cost_usd??0, ms:Math.round(performance.now()-start),
      input:(usage?.input_tokens??0)+(usage?.cache_read_input_tokens??0)+(usage?.cache_creation_input_tokens??0),
      output:usage?.output_tokens??0}
  } finally { await rm(cwd, {recursive:true,force:true}) }
}
const rows: Answer[] = await Bun.file(file("plain")).exists() ? await Bun.file(file("plain")).json() : []
const order = shuffle(tasks)
let cursor = 0
async function worker() {
  while (cursor < order.length) {
    const {id:task, prompt} = order[cursor++]!
    for (const {arm, digest:expected} of originalRows.filter(r => r.task === task)) {
      const bodies = leaves.filter(r => arm === "all" || routes[task].sent.includes(r.id)).map(r => r.body)
      const context = arm === "original" ? original : bodies.length ? header + bodies.join("\n") : ""
      const key = (format:string) => {
        const system = contract + format + "\n\n" + context
        return {system,digest:hash(JSON.stringify({model,arm,system,prompt}))}
      }
      if (key("Respond only with a JSON object with one string property called plan.").digest !== expected)
        throw Error("Changed instructions for " + task)
      const {system, digest} = key("Respond with the plan as plain text.")
      const old = rows.find(r => r.task === task && r.arm === arm)
      if (old && old.digest === digest && old.characters === context.length) continue
      if (!live || old) throw Error("Missing or changed cell " + task)
      rows.push({task,arm,digest,characters:context.length,...await author(system,prompt)})
      save(file("plain"),rows)
      console.log(rows.length, rows.at(-1)?.failure ?? "saved")
    }
  }
}
await Promise.all(Array.from({length:4},worker))
if (rows.length !== 72) throw Error("Missing plans")
const blind = shuffle(rows).map(({task,draft},i)=>({number:i+1,task,answer:draft}))
if (live) save(file("plain-blind"),blind)
else if (!Bun.deepEquals(await Bun.file(file("plain-blind")).json(),blind)) throw Error("Changed grading input")
