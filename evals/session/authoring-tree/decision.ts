// Synthetic evidence only. No model or key is needed for replay.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget } from "../../../src/decision-model.ts"
import { assess } from "../../../session/assessment.ts"
import { parseRule, hash } from "../../../session/rules.ts"
import { advance, type State } from "../../../session/state.ts"
import type { Event, Rule } from "../../../session/types.ts"
import { model, url } from "../incremental-plan.ts"
import { writeFileSync, renameSync } from "node:fs"

export const here = (file:string) => import.meta.dir + "/" + file
export const seed = async () => Promise.all(["history-evidence","history-learning","history-order","history-scope"].map(async id =>
  parseRule(id, await Bun.file(here("seed/" + id + ".md")).text())))
export const live = Bun.argv[2] === "live"
export function save(path:string, data:unknown) {
  writeFileSync(path + ".tmp", JSON.stringify(data, null, 2) + "\n")
  renameSync(path + ".tmp", path)
}

export async function recorded(name:string):Promise<import("../../../session/model.ts").Ask> {
  const file = Bun.file(here(name + ".json"))
  const allowMissing = name === "routing" || name === "full/routing"
  type Batch = {scores:(number|null)[]; requests:number|null; tokens:number|null}
  const batches:Record<string,Batch> = await file.exists() ? await file.json() : {}
  const layer = live ? DecisionModel.layerFor(endpointTarget({model, url,
    token:await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))})) : undefined
  return async (evidence,questions) => {
    const key = hash(JSON.stringify({model,url,evidence,questions}))
    if (!batches[key]) {
      if (!layer) throw Error("Missing response " + key)
      batches[key] = await Effect.runPromise(Effect.gen(function*(){
        const api = yield* DecisionModel
        const results = yield* api.ask("authoring",evidence,questions)
        const stats = (yield* api.stats).get("authoring")!
        return {scores:results.map(r => Result.isSuccess(r) ? r.success : null), requests:stats.requests,tokens:stats.inputTokens}
      }).pipe(Effect.provide(layer), Effect.timeout(5000))).catch(error => {
        // Preserve unavailable guidance in authoring comparisons. An offline
        // rerun must use the same missing answer, even if service has recovered.
        if (!allowMissing) throw error
        return {scores:questions.map(()=>null), requests:null, tokens:null}
      })
      save(file.name!,batches)
    }
    const batch = batches[key]!
    if (batch.scores.length !== questions.length || (!allowMissing && batch.scores.includes(null)))
      throw Error("Incomplete decision")
    return batch.scores.map(s => s ?? undefined)
  }
}

export async function provider(name:string, host:import("../../../session/types.ts").Host = "codex") {
  const ask = await recorded(name)
  return async (rules:Rule[], events:Event[]) => {
    const session = hash(JSON.stringify(events))
    const state:State = { events:[], seen:[], active:[] }
    const cache = {model, matches:new Map<string,number>()}
    const rows = []
    for (const [i,step] of events.entries()) {
      const event = {...step}
      advance(state,event)
      const checks:string[] = []
      const {reply,decisions,observations} = await assess({host,session,event},
        {session,state,id:hash(session+i),prior:[],revision:i+1},rules,async (evidence,questions) => {
          checks.push(hash(JSON.stringify({model,url,evidence,questions})))
          return ask(evidence,questions)
        },model,cache)
      rows.push({reply,decisions,checks,sent:observations.filter(o=>o.disclosed).map(o=>o.rule)})
    }
    return rows
  }
}

// Bind historical input digests to the source used when the study ran.
// Live comparisons always fingerprint the fixture code they execute.
export async function studyInput(path:string, revision="d3040d602756d08b9a067753de4f1f502427572e") {
  if (live) return Bun.file(here(path)).text()
  return (await Bun.$`git -C ${import.meta.dir} show ${revision+":evals/session/authoring-tree/"+path}`.quiet()).text()
}
export async function fullControl(path:string) {
  return (await Bun.$`git -C ${import.meta.dir} show ${"aa4e8dfc384b0692b343070996ce7265154689a9:"+path}`.quiet()).text()
}
