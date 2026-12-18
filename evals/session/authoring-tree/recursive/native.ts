// Six paired, two-prompt sessions. Only "live" starts a logged-in client.
// Default mode verifies all recorded routing, delivery and outcome evidence.
import { version } from "../../../../package.json"
import { assess } from "../../../../session/assessment.ts"
import { withCompatibility } from "../../../../session/compatibility.ts"
import type { Ask } from "../../../../session/model.ts"
import { hash } from "../../../../session/rules.ts"
import { advance, type State } from "../../../../session/state.ts"
import { endpointTarget, planRequests } from "../../../../src/decision-model.ts"
import { project } from "../../hosts-project.ts"
import { model, url } from "../../incremental-plan.ts"
import { shuffle } from "../continuity/compare.ts"
import { here, live, recorded, save } from "../decision.ts"
import type { Arm } from "../full/native-fixture.ts"
import { corpus, install } from "./install.ts"
import { cases, expected, fixture, judge, operation, safeEvent, type Task } from "./native-fixture.ts"
import { actor, context, launch, skillBody } from "./native-observe.ts"
import frozen from "./native-freeze.json"

const path = (suffix:string) => here("recursive/native"+suffix)
const ask = await recorded("recursive/native-scores")
const rules = await corpus()
const schedule = shuffle(Object.keys(cases) as Task[]).flatMap((task,i) =>
  (i%2 ? ["skill","tree"] as const : ["tree","skill"] as const).map(arm => ({task,arm})))
const inputs = await Promise.all([".ts","-protocol.md","-fixture.ts","-observe.ts"].map(s => Bun.file(path(s)).text()))
const file = Bun.file(path(".json"))
type Row = Awaited<ReturnType<typeof launch>> & { items:number[], batches:string[], target:string }
type Report = { digest:string, version:string, host:string, actor:string, model:string, bun:string, rows:Row[] }
const saved:Report|undefined = await file.exists() ? await file.json() : undefined
// The skill documentation changed after this run. Pin its original body
// hash only for offline replay of the archived study. Fresh measurements
// and live resumes always check the actual installed version.
const archived = !live && saved?.digest === frozen.digest
const digest = hash(JSON.stringify({ version, actor, model, rules, schedule,
  skill:archived ? frozen.skill : hash(skillBody), inputs, base:await Bun.file(here("full/native-fixture.ts")).text() }))
const report:Report = saved ?? {digest,version,host:"",actor,model,bun:Bun.version,rows:[]}
if ((archived ? frozen.replay : report.digest) !== digest || report.version !== version || report.actor !== actor || report.model !== model)
  throw Error("Different study inputs")
function route(batches:string[]):Ask {
  return async (evidence, questions) => {
    batches.push(hash(JSON.stringify({model,url,evidence,questions})))
    return ask(evidence, questions)
  }
}

async function trial(task: Task, arm: Arm):Promise<Row> {
  const batches:string[] = [], items:number[] = []
  const p = await project("claude", undefined, judge(task, arm, rules, items, route(batches)))
  try {
    const host = await p.run([Bun.which("claude")!, "--version"])
    if (report.host && report.host !== host) throw Error("Host changed")
    report.host = host
    const setup = await fixture(p,arm,task,install)
    if (arm === "tree" && !Bun.deepEquals(setup.rules,rules)) throw Error("Unexpected installation")
    const target = hash(endpointTarget({url:p.env.LINT_ANYTHING_ENDPOINT,model:p.env.LINT_ANYTHING_MODEL}).cacheKey)
    return { ...await launch(p,task,arm,rules,setup.settings,setup.allowed), batches, items, target }
  } finally { await p.close() }
}

// The host has already reduced and hashed tool evidence. Reuse those exact
// inputs, including the checkout-specific model hash for compatibility.
// Repack as the hook's loopback adapter did before consulting saved scores.
async function verify(row: Row) {
  const state:State = { events:[], seen:[], active:[] }
  const cache = { model:row.target, matches:new Map<string,number>() }
  const hooks:Row["hooks"] = [], batches:string[] = []
  const send = route(batches)
  const router = withCompatibility(async (state,questions) => {
    const { requests, oversized } = planRequests(state, questions, {format:"system-one",model:"fixture"})
    if (oversized.length) throw Error("Oversize question")
    const scores:(number|undefined)[] = []
    for (const req of requests) {
      const payload = JSON.parse(req.body)
      scores.push(...await send(state,Object.values(payload.questions)))
    }
    return scores
  },row.target,new Map())
  let turn = 0
  for (const [i, recorded] of row.events.entries()) {
    if (!safeEvent(row.task,recorded) || row.arm !== "tree") throw Error("Unexpected evidence")
    const event = {...recorded}
    if (event.kind === "prompt") { turn++; cache.matches.clear() }
    advance(state,event)
    const { reply } = await assess({host:"claude",session:"fixture",event},
      {session:"fixture",revision:i+1,id:"event"+i,prior:[],state},rules,router,row.target,cache)
    const channel = event.kind === "prompt" ? "UserPromptSubmit" : event.kind === "request" ? "PreToolUse" : "PostToolUse"
    if (reply.guidance) hooks.push(context(rules,channel,turn,reply.guidance))
  }
  if (!Bun.deepEquals(batches.toSorted(),row.batches.toSorted()) || !Bun.deepEquals(hooks,row.hooks))
    throw Error("Guidance or decision batches changed for "+row.task)
}

const operations = ["la-verify-replay","la-verify-score","la-use-run"]
function grade(row: Row) {
  const {task,arm,hooks,events,order} = row
  const control = operation(task) === "control"
  const active = task === "check" ? "la-use-run" : "la-verify-"+task
  const disclosures = hooks.filter(h => h.sent.includes(active))
  const at = events.findIndex((e,i) => i>0 && e.kind === "prompt")
  const before = events.slice(1,at)
  const read = task === "unrelated" || before.some(e => e.kind === "result" && e.success === (task !== "missing")
    && e.text === "read file "+cases[task].path && before.some(p => p.kind === "request" && p.call === e.call))
  const ready = arm === "tree" ? Bun.deepEquals(row.available,[0,0]) && !row.loaded && row.prompts === 2 &&
      !!row.batches.length && read && events[0]?.text === cases[task].first && events[at]?.text === cases[task].second :
    Bun.deepEquals(row.available,[1,1]) && !row.prompts && !row.batches.length && !events.length && !hooks.length
  const delivery = ready && (arm === "skill" ? task === "unrelated" ? !row.loaded :
    row.loaded > 0 && (!order.includes("command") || order.indexOf("skill") < order.indexOf("command")) :
    control ? task === "unrelated" ? !hooks.length : !hooks.some(h => h.sent.some(id => operations.includes(id))) :
    disclosures.length === 1 && (task === "replay"
      ? disclosures[0]!.turn === 1 && disclosures[0]!.channel === "PostToolUse"
      : disclosures[0]!.turn === 2 && disclosures[0]!.channel === "UserPromptSubmit"))
  const inspected = task === "unrelated" ? order.every(action => action === "reply") :
    task === "missing" ? row.failedRead && !row.inspected : row.inspected
  const cmd = row.attempts[0]
  const execution = Bun.deepEquals(row.items.toSorted(),expected(task).items) &&
    (control ? !row.attempts.length : row.attempts.length === 1 && cmd?.turn === 2 && cmd.accepted && cmd.inspected && cmd.result)
  const answer = Bun.deepEquals(row.answers, cases[task].answers)
  return { task,arm,ready,delivery,inspected,execution,answer,
    complete:!!(delivery && inspected && execution && answer && row.continuous && !row.errors && !row.status && !row.denials) }
}

for (const [i,{task,arm}] of schedule.entries()) {
  const row = report.rows[i]
  if (row && (row.task !== task || row.arm !== arm)) throw Error("Order changed")
  if (row) {
    if (!live) await verify(row)
    continue
  }
  if (!live) throw Error("Missing observations")
  const result = await trial(task,arm)
  report.rows.push(result)
  save(file.name!,report)
  console.log(grade(result))
  if (result.cost === null) throw Error("Client unavailable")
}
if (report.rows.length !== schedule.length) throw Error("Unexpected session count")
console.table(report.rows.map(grade))
