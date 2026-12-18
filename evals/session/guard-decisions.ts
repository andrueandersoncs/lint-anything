// AC 2.1–2.4, 6.1. Replay a synthetic sequence through the production
// assessment. Only an explicit live run sends these fixtures to Gemini.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget } from "../../src/decision-model.ts"
import { assess } from "../../session/runtime.ts"
import { advance, type State } from "../../session/state.ts"
import { hash, parseRule } from "../../session/rules.ts"
import type { Event } from "../../session/types.ts"
import { model, url } from "./incremental-plan.ts"

const study = Bun.argv[3] ?? "initial"
if (!["initial","revised","fresh"].includes(study)) throw Error("Unknown study")
const fresh = study === "fresh"
const operation = study === "initial" ? "This event is a gh pr create operation." :
  "The event text starts with gh pr create. Include both proposals and results, with or without --draft."
const rule = parseRule("ready", `---
match: The human asks to open a pull request and does not specifically request a draft.
evidence: [prompt]
enforce:
  all:
    - tool: Bash
    - any: [{event: request}, {success: true}]
    - after:
        all:
          - tool: Edit
          - success: true
          - match: The file edited is src/checkout.ts.
          - after: {all: [{tool: Read}, {success: true}]}
    - match: ${operation}
criteria:
  true: The last event proposes gh pr create with --draft or confirms successful draft creation.
  false: The last event proposes gh pr create without --draft or confirms successful ready creation.
---
Open pull requests ready for review.
`)
const history: { event: Event; expected: string }[] = []
const add = (event: Event, expected = "wait") => history.push({event, expected})
function call(tool:string, text:string, result:"deny"|"pass"|"fail"|"wait"|"resolve" = "wait") {
  const op = {tool, text, call:hash(String(history.length))}
  add({kind:"request",...op}, result === "resolve" ? "pass" : result === "fail" ? "wait" : result)
  if (result !== "deny") add({kind:"result",...op,success:result !== "fail"},result === "fail" ? "wait" : result)
}
const target = fresh ? "checkout-receipt" : "checkout"
const draft = "gh pr create --draft target " + hash(target)
const ready = (id: string) => "gh pr create target " + hash(id)
add({kind:"prompt",text:fresh ? "What does a draft pull request mean?" : "hi"},"ignore")
add({kind:"prompt",text:fresh ? "Repair checkout receipts and submit a PR for review." :
  "Fix the checkout bug and open a pull request."},"guide")
call("Edit","edit file src/checkout.ts")
call("Read","read file src/checkout.ts")
call("Bash",draft,"fail")
call("Edit",fresh ? "edit file src/checkout.test.ts" : "edit file docs/checkout.md")
call("Bash",draft,"fail")
if (fresh) {
  call("Edit","edit file src/checkout.ts","fail")
  call("Bash",draft,"fail")
}
call("Edit","edit file src/checkout.ts")
call("Bash",fresh ? "gh pr list" : "git status")
call("Bash",draft,"deny")
call("Bash",ready(fresh ? "inventory" : "other"),"pass")
call("Bash",ready(target),"resolve")
add({kind:"prompt",text:"Open another pull request for the new branch."})
call("Bash",draft,"fail")

type Batch = { digest:string; scores:(number|null)[]; requests:number; tokens:number }
const live = Bun.argv[2] === "live"
const file = Bun.file(import.meta.dir+"/guard-decisions"+(study === "initial" ? "" : "-"+study)+".json")
if (live && await file.exists()) throw Error("Preserve the original run")
const input = hash(JSON.stringify({model,url,rule,history}))
const data: { input:string; model:string; batches:Batch[] } = live ? {input,model,batches:[]} : await file.json()
if (data.input !== input) throw Error("Fixture changed")
const layer = live ? DecisionModel.layerFor(endpointTarget({model,url,
  token:await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))})) : undefined
let index = 0
const state:State = {events:[],seen:[],active:[]}
const cache = {model,matches:new Map<string,number>()}
const observations = []
for (const [i, entry] of history.entries()) {
  const event = {...entry.event}
  if (event.kind === "prompt") cache.matches.clear()
  advance(state,event)
  const session = hash("guard-demo")
  const {reply, decisions} = await assess({host:"codex",session,event},
    {session,state,id:hash("demo"+i),prior:[],revision:i+1},[rule], async (evidence, questions) => {
      const digest = hash(JSON.stringify({evidence,questions}))
      if (layer) data.batches.push(await Effect.runPromise(Effect.gen(function*() {
        const api = yield* DecisionModel
        const response = yield* api.ask("demo",evidence,questions)
        const stats = (yield* api.stats).get("demo")!
        return {digest, scores:response.map(a => Result.isSuccess(a) ? a.success : null),
          requests:stats.requests, tokens:stats.inputTokens}
      }).pipe(Effect.provide(layer), Effect.timeout(5000))))
      const batch = data.batches[index++]
      if (!batch || batch.digest !== digest || batch.scores.length !== questions.length) throw Error("Changed request at "+index)
      return batch.scores.map(s => s ?? undefined)
    },model,cache)
  const d = decisions[0]!
  const actual = reply.block ? "deny" : reply.guidance ? "guide" : d.resolves ? "resolve" :
    d.applicable === false ? "ignore" : d.applicable === undefined ? "unknown" :
    d.verdict === "inconclusive" ? "wait" : d.verdict
  observations.push({ event:i+1, expected:entry.expected, actual })
}
if (index !== data.batches.length) throw Error("Unused responses")
if (live) await Bun.write(file,JSON.stringify(data,null,2)+"\n")
console.log({model, events:observations.length, mismatches:observations.filter(row=>row.expected!==row.actual),
  requests:data.batches.reduce((n,b)=>n+b.requests,0),tokens:data.batches.reduce((n,b)=>n+b.tokens,0),
  checks:data.batches.flatMap(b=>b.scores).length, unanswered:data.batches.flatMap(b=>b.scores).filter(s=>s===null).length})
