// One diagnostic pair only. Same two requests and host settings as replay.
// The only new spellings quote individual, previously approved words.
import { version } from "../../../../package.json"
import { assess } from "../../../../session/assessment.ts"
import { withCompatibility } from "../../../../session/compatibility.ts"
import type { Ask } from "../../../../session/model.ts"
import { hash } from "../../../../session/rules.ts"
import { advance, type State } from "../../../../session/state.ts"
import { endpointTarget, planRequests } from "../../../../src/decision-model.ts"
import { project } from "../../hosts-project.ts"
import { model, url } from "../../incremental-plan.ts"
import { here, live, recorded, save } from "../decision.ts"
import type { Arm, Project } from "../full/native-fixture.ts"
import { cases, expected, fixture, judge, safeEvent } from "./native-fixture.ts"
import { actor, context, launch, skillBody } from "./native-observe.ts"
import { corpus, install } from "./install.ts"

const rules = await corpus(), order = ["tree","skill"] as const
const file = Bun.file(here("recursive/native-quotes.json"))
const ask = await recorded("recursive/native-quotes-scores")
const digest = hash(JSON.stringify({ version, actor, model, rules, order, skill:hash(skillBody),
  source:await Promise.all(["recursive/native-quotes","recursive/native-observe","recursive/native-fixture",
    "full/native-fixture"].map(s => Bun.file(here(s+".ts")).text())) }))

// Classification is observation only. No token obtained by stripping quotes
// or splitting a proposal is ever used to allow a command or written to disk.
function describe(command:string, original:string[], allowed:string[]) {
  const parts = command.trim().split(/\s+/)
  const [program, script, ...args] = parts.map(w => w.replace(/^(['"])(.*)\1$/, "$2"))
  const required = original[0]!.split(" ").slice(2)
  return {
    accepted:allowed.includes(command.trim()), original:original.includes(command.trim()),
    single:command.includes("'"), double:command.includes('"'),
    quotedPositions:parts.slice(0,5).map(s => /^(['"]).*\1$/.test(s)),
    bun:program === "bun", helper:original.some(s => s.split(" ")[1] === script),
    replayFilename:script?.endsWith("/replay.js") ?? false, arguments:args.length,
    missing:required.map(value => !args.includes(value)), extras:args.filter(a => !required.includes(a)).length,
    differentPath:args.some(a => !required.includes(a) && /\.(md|json)$/.test(a)),
    draftFirst:args[0] === required[0], flag:args.some(a => a.startsWith("-")),
    shellSyntax:/[;&|<>()$\x60\\\n\r]/.test(command), spacing:/  |\t/.test(command)
  }
}

async function quoted(p:Project, arm:Arm) {
  const {settings,allowed:original} = await fixture(p,arm,"replay",install)
  const allowed = original.flatMap(c => {
    const [program,...paths] = c.split(" ")
    if (program !== "bun" || paths.length !== 4 || paths.some(s => !/^[\w.@/-]+$/.test(s)))
      throw Error("Unexpected fixture path")
    return paths.reduce((prefixes,word) => prefixes.flatMap(prefix =>
      [word,"'"+word+"'",'"'+word+'"'].map(arg => prefix+" "+arg)), ["bun"])
  })
  const guard = p.home+"/guard.ts"
  const source = await Bun.file(guard).text()
  if (source.split(JSON.stringify(original)).length !== 2 || !source.includes("const ok ="))
    throw Error("Fixture guard changed")
  const observe = `if (name === "Bash") {
  try {
    const row = (${describe.toString()})(i.command, ${JSON.stringify(original)}, ${JSON.stringify(allowed)})
    appendFileSync(${JSON.stringify(p.home+"/forms")},JSON.stringify(row)+"\\n")
  } catch { console.error("Denied fixture action"); process.exit(2) }
}
`
  await Bun.write(guard,'import { appendFileSync } from "node:fs"\n'+source
    .replace(JSON.stringify(original),JSON.stringify(allowed)).replace("const ok =", () => observe+"const ok ="))
  settings.permissions.allow = ["Skill(.claude:lint-anything)", ...allowed.map(c => "Bash("+c+")")]
  return { settings, allowed }
}

type Row = Awaited<ReturnType<typeof launch>> & {
  target:string, batches:string[], items:number[], forms:ReturnType<typeof describe>[]
}
type Report = { digest:string, version:string, actor:string, model:string, host:string, rows:Row[] }
const report:Report = await file.exists() ? await file.json() : { digest,version,actor,model,host:"",rows:[] }
if (report.digest !== digest) throw Error("Changed diagnostic")
function route(batches:string[]):Ask {
  return async (evidence,questions) => {
    batches.push(hash(JSON.stringify({model,url,evidence,questions})))
    return ask(evidence,questions)
  }
}
async function trial(arm:Arm):Promise<Row> {
  const batches:string[] = [], items:number[] = []
  const p = await project("claude",undefined,judge("replay",arm,rules,items,route(batches)))
  try {
    const host = await p.run([Bun.which("claude")!,"--version"])
    if (report.host && report.host !== host) throw Error("Host changed")
    report.host = host
    const {settings,allowed} = await quoted(p,arm)
    const target = hash(endpointTarget({url:p.env.LINT_ANYTHING_ENDPOINT,model:p.env.LINT_ANYTHING_MODEL}).cacheKey)
    const result = await launch(p,"replay",arm,rules,settings,allowed)
    const log = Bun.file(p.home+"/forms")
    const forms = await log.exists() ? (await log.text()).trim().split("\n").map(line=>JSON.parse(line)) : []
    return {...result,target,batches,items,forms}
  } finally { await p.close() }
}

async function replay(row:Row) {
  const batches:string[] = [], hooks:Row["hooks"] = []
  const send = route(batches)
  const router = withCompatibility(async (state,questions) => {
    const {requests,oversized} = planRequests(state,questions,{format:"system-one",model:"fixture"})
    if (oversized.length) throw Error("Oversize question")
    return (await Promise.all(requests.map(r => send(state,Object.values(JSON.parse(r.body).questions))))).flat()
  },row.target,new Map())
  const state:State = { events:[], seen:[], active:[] }
  const cache = {model:row.target,matches:new Map<string,number>()}
  let turn = 0
  for (const [i,ev] of row.events.entries()) {
    if (row.arm !== "tree" || !safeEvent("replay",ev)) throw Error("Unexpected evidence")
    const event = {...ev}
    if (event.kind === "prompt") { turn++; cache.matches.clear() }
    advance(state,event)
    const {reply} = await assess({host:"claude",session:"fixture",event},
      {session:"fixture",revision:i+1,id:"event"+i,prior:[],state},rules,router,row.target,cache)
    const channel = event.kind === "prompt" ? "UserPromptSubmit" : event.kind === "request" ? "PreToolUse" : "PostToolUse"
    if (reply.guidance) hooks.push(context(rules,channel,turn,reply.guidance))
  }
  if (!Bun.deepEquals(hooks,row.hooks) || !Bun.deepEquals(batches.toSorted(),row.batches.toSorted()))
    throw Error("Different replay")
}

for (const [i,arm] of order.entries()) {
  const saved = report.rows[i]
  if (!saved && !live) throw Error("Missing diagnostic")
  const row = saved ?? await trial(arm)
  if (!saved) { report.rows.push(row); save(file.name!,report) }
  if (row.arm !== arm || row.task !== "replay" || row.forms.length !== row.attempts.length ||
      row.forms.some((f,i) => f.accepted !== row.attempts[i]!.accepted)) throw Error("Missing proposal evidence")
  if (!live) await replay(row)
  const attempt = row.attempts[0]
  console.log(arm, row.forms, {
    executed:row.attempts.length === 1 && attempt?.turn === 2 && attempt.accepted && attempt.inspected &&
      attempt.result && Bun.deepEquals(row.items.toSorted(),expected("replay").items),
    answer:Bun.deepEquals(row.answers,cases.replay.answers),denials:row.denials
  })
}
if (report.rows.length !== 2) throw Error("Unexpected count")
