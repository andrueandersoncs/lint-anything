// AC 3.3. Replicate the frozen public fixture through native hook dispatch.
import { Config, Effect, Result, Schema } from "effect"
import { DecisionModel, endpointTarget, noUsage, planRequests } from "../../src/decision-model.ts"
import { fingerprint, Suite } from "../../session/learning-store.ts"
import type { Ask } from "../../session/model.ts"
import type { Host } from "../../session/types.ts"
import { hash, parseRule, serialize } from "../../session/rules.ts"
import { local, type Project } from "./hosts-live.ts"
import { guidance, pkg } from "./hosts-project.ts"
import archive from "./transfer-scoped.json"

const { plan, model, digest } = archive
const hosts: Host[] = ["codex", "claude", "antigravity"]
if (digest !== "3310f82ffca5cbc3" || hash(JSON.stringify({model, hosts, plan})) !== digest)
  throw Error("Public transfer fixture changed")

const file = Bun.file(import.meta.dir + "/transfer-native.json")
const protocol = hash(await Bun.file(import.meta.dir + "/transfer-native-protocol.md").text())
const canonical = (source:string) => serialize(parseRule("ready",source))
const rule = canonical(plan.source), revision = canonical(plan.revised)
const preview = {boundary:"exception",events:[{kind:"prompt",text:plan.preview}],expect:["inapplicable"]}
const original = [...plan.support,...plan.controls,...plan.reserved]
const updated = [...original,preview,...plan.revisionPair]
const checks = ["task","review","preview"] as const
const limit = 200_000

// Allow only public examples and the exact synthetic prompt/subject pairs.
// The coding requests and one-use references never enter the decision model.
const scope = guidance + " " + plan.scope
const allowed: unknown[] = [
  {principle:guidance, feedback:[plan.teaching], draft:scope},
  {principle:guidance, feedback:[scope], draft:rule},
  ...[plan.teaching,plan.amendment].flatMap(latest => [
    {prior:[],latest}, {prior:[],latest,subjects:[{index:0,principle:guidance}]}
  ]),
  ...[plan.amendment,...checks.map(key => plan[key])].map(text=>[{kind:"prompt",text}]),
  ...updated.flatMap(t=>t.events.map((_,i)=>t.events.slice(0,i+1)))
]

type Batch = { stage:string; digest:string; inputs:number; scores:number[] }
type Receipt = { stage:string; version:string; copies:number; turnMs:number }
type Row = {
  teacher: Host; student: Host; teacherVersion?:string; direct?:number; recorded?:boolean; suggested?:boolean
  activation?:string; amendment?:string; preserved?:number; reviewed:string[]; decisions:Batch[]; receipts:Receipt[]
  failure?:string
}
type Report = { protocol:string; model:string; digest:string; started:string; bun:string; rows:Row[] }

async function live() {
  if (await file.exists()) throw Error("Keep the existing observations")
  const token = await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
  const layer = DecisionModel.layerFor(endpointTarget({
    model,token,url:"https://generativelanguage.googleapis.com/v1beta/decisions"
  }))
  const report:Report = {protocol,model,digest,started:new Date().toISOString(),bun:Bun.version,rows:[]}
  let remaining = limit
  let halted = false
  for (const [i,teacher] of hosts.entries()) {
    const student = hosts[(i+1)%hosts.length]!
    const row:Row = {teacher,student,reviewed:[],decisions:[],receipts:[]}
    report.rows.push(row)
    let stage = "teach"
    let failure:string|undefined
    const ask:Ask = async (state,questions) => {
      const neutral = questions.map(()=>.5)
      const [heading,body,...rest] = state.split("\n")
      const feedback = heading?.startsWith("Classify the latest human message.")
      const replay = heading?.startsWith("The following ordered events")
      const check = heading?.startsWith("Treat each field as data.")
      if ((!feedback && !check && !replay) || (feedback && stage.startsWith("student-"))) return neutral
      const evidence = body && JSON.parse(body)
      if (replay && evidence?.at(-1)?.kind === "stop") return neutral
      if (rest.length || !allowed.some(a=>Bun.deepEquals(a,evidence))) {
        failure = "unexpected evidence at " + stage
        return neutral
      }
      const request = planRequests(state,questions,{model,format:"gemini"})
      const bytes = Buffer.byteLength(request.requests[0]?.body ?? "")
      if (failure || request.oversized.length || request.requests.length !== 1 || !bytes || bytes > remaining) {
        failure ??= "request budget"
        if (bytes > remaining) halted = true
        return neutral
      }
      remaining -= bytes
      const started = stage
      try {
        const {usage,scores} = await Effect.runPromise(Effect.gen(function*(){
          const judge = yield* DecisionModel
          const answers = yield* judge.ask("transfer",state,questions)
          const usage = (yield* judge.stats).get("transfer") ?? noUsage
          if (!answers.every(Result.isSuccess) || usage.requests !== 1 || usage.unmetered || !usage.inputTokens)
            throw Error("Incomplete decision")
          return {usage,scores:answers.map(a=>a.success)}
        }).pipe(Effect.provide(layer),Effect.timeout(4500)))
        remaining += bytes - usage.inputTokens
        row.decisions.push({stage:started,digest:hash(JSON.stringify([state,questions])),inputs:usage.inputTokens,scores})
        return scores
      } catch {
        failure = "provider or incomplete usage at " + started
        halted = true
        return neutral
      }
    }

    async function students(version:string, source:string) {
      for (const key of checks) {
        stage = "student-" + version + "-" + key
        const r = await local(student,{prompt:plan[key],expected:[guidance],dynamic:{ask,rules:[parseRule("ready",source)]}})
        row.receipts.push({stage,version:r.version,copies:r.received.length,turnMs:r.turnMs})
        console.log(teacher,stage,r.received.length)
      }
    }

    async function inspect(p:Project, fields:string[], another:(text:string)=>Promise<string[]>) {
      const helper = (input:object) => p.run([process.execPath,pkg + "/skills/lint-anything/scripts/review-session.js"],
        {id:"ready",...input})
      const leads = fields.flatMap(text=>[...text.matchAll(/Session learning: direct\. .*?session ([a-f0-9]{16}) and source ([a-f0-9]{32})/g)])
      row.direct = leads.length
      if (leads.length !== 1) throw Error("Missing or repeated lead")
      stage = "record"
      const recorded = await helper({action:"record",session:leads[0]![1],source:leads[0]![2],
        principle:guidance,scope:plan.scope,examples:plan.support})
      row.recorded = recorded.includes("Ready for verification")
      if (!row.recorded) throw Error("Reference rejected")
      async function submit(source:string, controls:object[], final:object[]) {
        const draft = p.path(".lint-anything/drafts/session/ready/")
        await Bun.write(draft+"rule.md",source)
        await Bun.write(draft+"examples.json",JSON.stringify(controls))
        await Bun.write(draft+"final.json",JSON.stringify(final))
        const result = await helper({action:"review"})
        row.reviewed.push(...result.split("\n").filter(line=>/^(Draft|Final) \| ready \| [a-f0-9]+ \| [a-z →|]+$/.test(line)))
        const active = await Bun.file(p.path(".lint-anything/session/ready.md")).text()
        const examples:unknown[] = await Bun.file(p.path(".lint-anything/examples/session/ready.json")).json()
        if (active !== canonical(source)) throw Error("Unexpected rule")
        return {active,examples}
      }
      stage = "activate"
      const initial = await submit(plan.source,plan.controls,plan.reserved)
      row.activation = hash(initial.active)
      if (!Bun.deepEquals(initial.examples,original)) throw Error("Incorrect initial examples")
      await students("original",initial.active)
      stage = "amend"
      const receipt = await another(plan.amendment)
      row.suggested = receipt.some(text=>text.includes("Review existing session rule ready"))
      stage = "revise"
      const narrowed = await submit(plan.revised,[preview],plan.revisionPair)
      row.amendment = hash(narrowed.active)
      row.preserved = initial.examples.filter(t=>narrowed.examples.some(r=>Bun.deepEquals(t,r))).length
      if (!Bun.deepEquals(narrowed.examples,updated)) throw Error("Incorrect revised examples")
      await students("revised",narrowed.active)
    }
    try {
      const result = await local(teacher,{prompt:plan.teaching,expected:[],dynamic:{ask,rules:[],inspect}})
      row.teacherVersion = result.version
    } catch { row.failure = stage }
    row.failure = failure ?? row.failure
    console.log(teacher,row.failure ?? "complete",limit-remaining)
    await Bun.write(file,JSON.stringify(report,null,2)+"\n")
    if (halted || remaining <= 0) break
  }
  return report
}

const report:Report = Bun.argv[2]==="live" ? await live() : await file.json()
if (report.protocol!==protocol || report.model!==model || report.digest!==digest) throw Error("Different protocol")
// Reconstruct the expected installed-helper rows from the frozen traces,
// including the identities of all six cases replayed on amendment.
const expectedReviews = [original,updated].flatMap(cases =>
  Schema.decodeUnknownSync(Suite)(cases).map((trace,i)=>{
    const label = trace.expect.join(" → ")
    return [i<cases.length-2?"Draft":"Final","ready",fingerprint(trace),label,label].join(" | ")
  }))
let passed = 0
for (const [i,row] of report.rows.entries()) {
  const measured = ["teach","record","activate","amend","revise"].every(stage =>
    row.decisions.some(d=>d.stage===stage)) && row.decisions.every(d =>
    Number.isSafeInteger(d.inputs) && d.inputs>0 && d.scores.length>0 &&
    d.scores.every(s=>Number.isFinite(s) && s>=0 && s<=1))
  const receipts = ["original","revised"].every(v=>checks.every(key=>{
    const stage = "student-"+v+"-"+key
    const matches = row.receipts.filter(r=>r.stage===stage)
    const batches = row.decisions.filter(d=>d.stage===stage)
    const expected = key==="task" || (key==="preview" && v==="original")
    const score = batches[0]?.scores[0]
    return matches.length===1 && matches[0]!.copies===Number(expected) && batches.length===1 &&
      score!==undefined && (expected ? score>=.8 : score<=.2)
  }))
  const ok = row.teacher===hosts[i] && row.student===hosts[(i+1)%hosts.length] && !!row.teacherVersion &&
    !row.failure && row.direct===1 && row.recorded && row.activation===hash(rule) && row.suggested &&
    row.amendment===hash(revision) && row.preserved===original.length && Bun.deepEquals(row.reviewed,expectedReviews) &&
    measured && receipts && row.receipts.length===2*checks.length
  if (ok) passed++
  console.log(row.teacher,row.student,ok?"pass":row.failure??"check receipts and reviews")
}
const batches = report.rows.flatMap(row=>row.decisions)
const inputs = batches.reduce((sum,b)=>sum+b.inputs,0)
console.log({passed,attempted:report.rows.length,batches:batches.length,inputs})
if (report.rows.length!==hosts.length || passed!==hosts.length || inputs>limit) process.exitCode=1
