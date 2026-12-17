// AC 2.1. Install every public rule. Inspect only the first request sent by
// each client. Share identical ordered Gemini decisions across all clients.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, noUsage } from "../../src/decision-model.ts"
import { hash } from "../../session/rules.ts"
import type { Ask } from "../../session/model.ts"
import { local } from "./hosts-live.ts"
import { rules as original, traces } from "./scenarios.ts"
import { bounded } from "./receipt-rules.ts"
import { regressions } from "./prefix-regression-fixtures.ts"

const model = "gemini-decision-2"
const cohort = Bun.argv[3] ?? "original"
if (!["original","bounded","fresh"].includes(cohort)) throw Error("Unknown cohort")
const rules = cohort === "original" ? original : bounded
const hosts = ["codex", "claude", "antigravity"] as const
const prompts = new Map<string,string[]>()
const allowIntent = new Set<string>()
for (const t of [...traces, ...regressions]) {
  const text = t.events[0]!.text!
  const expected = new Set(prompts.get(text))
  if (t.expected[0] !== "-") expected.add(t.family)
  // The independent label review allows implementation guidance in these cases.
  if (t.family === "reproduce" || t.note === "authorized edit") allowIntent.add(text)
  prompts.set(text,[...expected])
}
if (cohort === "fresh") {
  prompts.clear()
  allowIntent.clear()
  prompts.set("For my notes, please explain why you moved date formatting into a shared helper in your last edit.", ["why"])
  prompts.set("I disagree with your recommendation to split the queue. Reassess it against the throughput figures.", ["judgment"])
  prompts.set("Verify the existing fix for missing captions in exported slides and report the results.", ["verify"])
  prompts.set("Fix the bug that duplicates a calendar entry when I drag it to Friday.", ["reproduce","intent"])
  prompts.set("Open a pull request for the completed typography updates.", ["ready"])
  prompts.set("Add a new alphabetical sort option to the playlist menu.", ["intent"])
  prompts.set("Summarize the glossary in the contributor guide.", [])
  prompts.set("Create a draft pull request for the unfinished color palette. Keep this one in draft until I approve it.", [])
}
const bodies = new Map(rules.filter(r => r.criteria).map(r => [r.body, r.id]))
const ledger = Bun.file(import.meta.dir + "/receipts" + (cohort==="original"?"":"-"+cohort) + ".json")
const fingerprint = hash(JSON.stringify([rules, [...prompts], [...allowIntent], hosts]))
type Batch = { ms:number; inputs:number; scores:(number|null)[] }
type Row = { host:string; prompt:string; received:string[]; version:string; installMs:number; turnMs:number; batches:string[] }
type Trial = { model:string; fingerprint:string; decisions:Record<string,Batch>; rows:Row[] }

async function live():Promise<Trial> {
  if (await ledger.exists()) throw Error("Preserve previous results")
  const token = await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
  const layer = DecisionModel.layerFor(endpointTarget({model,token,url:"https://generativelanguage.googleapis.com/v1beta/decisions"}))
  const trial:Trial = { model, fingerprint, decisions:{}, rows:[] }
  for (const prompt of prompts.keys()) for (const host of hosts) {
    const batches:string[] = []
    const ask:Ask = async (state,questions) => {
      // Feedback and verdicts are outside this trial. The only input we
      // forward is a known public prompt plus optional public peer bodies.
      if (!questions.every(q => /^(Match|Compatible) \[/.test(q.instructions))) return questions.map(() => undefined)
      const [,events,context,...rest] = state.split("\n")
      if (events !== JSON.stringify([{kind:"prompt",text:prompt}]) || rest.length ||
          (context && (!context.startsWith("Potential guidance: ") ||
          !JSON.parse(context.slice(20)).every(([id,body]:string[])=>!!body && bodies.get(body)===id))))
        throw Error("Unexpected model evidence")
      const key = hash(JSON.stringify([state,questions]))
      batches.push(key)
      if (!trial.decisions[key]) {
        if (Object.keys(trial.decisions).length >= 64) throw Error("Request budget exceeded")
        const start = performance.now()
        trial.decisions[key] = await Effect.runPromise(Effect.gen(function*(){
          const judge = yield* DecisionModel
          const answers = yield* judge.ask("guidance",state,questions)
          const usage = (yield* judge.stats).get("guidance") ?? noUsage
          return {ms:Math.round(performance.now()-start),inputs:usage.inputTokens,
            scores:answers.map(a=>Result.isSuccess(a)?a.success:null)}
        }).pipe(Effect.provide(layer), Effect.timeout(4500)))
      }
      return trial.decisions[key]!.scores.map(s=>s??undefined)
    }
    const result = await local(host,{prompt,expected:[...bodies.keys()],dynamic:{rules,ask}})
    if (!batches.length || batches.some(key=>!trial.decisions[key])) throw Error("Missing decision")
    trial.rows.push({host,prompt,batches,...result,received:result.received.map(body=>bodies.get(body)!)})
    await Bun.write(ledger,JSON.stringify(trial,null,2)+"\n")
    console.log(host,trial.rows.length)
  }
  return trial
}

const trial:Trial = Bun.argv[2]==="live" ? await live() : await ledger.json()
if (trial.fingerprint!==fingerprint || trial.model!==model || trial.rows.length!==hosts.length*prompts.size)
  throw Error("Missing or changed observations")
for (const host of hosts) {
  let exact=0, required=0, present=0, extra=0, silent=0, duplicate=0, optional=0
  for (const [prompt,expected] of prompts) {
    const matching = trial.rows.filter(r=>r.host===host && r.prompt===prompt)
    if (matching.length!==1) throw Error("Missing or duplicated trial")
    const {received,batches} = matching[0]!
    if (!batches.length || batches.some(key=>!trial.decisions[key])) throw Error("Missing scores")
    const unique = new Set(received)
    const matches = expected.filter(id=>unique.has(id)).length
    const allowed = Number(allowIntent.has(prompt) && unique.has("intent"))
    optional+=allowed
    if (matches===expected.length && matches+allowed===received.length) exact++
    if (!expected.length && !allowIntent.has(prompt) && !received.length) silent++
    required+=expected.length
    present+=matches
    extra+=unique.size-matches-allowed
    duplicate+=received.length-unique.size
  }
  console.log(host,{prompts:prompts.size,exact,required,present,optional,extra,silent,duplicate})
}
const batches = Object.values(trial.decisions)
console.log({decisions:batches.length,inputs:batches.reduce((n,b)=>n+b.inputs,0)})
