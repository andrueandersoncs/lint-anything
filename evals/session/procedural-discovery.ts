// Offline by default. Supply only synthetic evidence to one fixed provider in live mode.
import { Config, Effect, Result } from "effect"
import { version } from "../../package.json"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import { assessPrinciples, discover, type Relation } from "../../session/discovery.ts"
import { recognize } from "../../session/learning.ts"
import type { Ask } from "../../session/model.ts"
import type { Event } from "../../session/types.ts"
import * as original from "./procedural-discovery-cases.ts"
import * as confirmation from "./procedural-discovery-holdout.ts"
import { assessPrinciples as initial } from "./procedural-discovery-initial.ts"
import proposed from "./procedural-discovery-authored.json"
import { reviewed } from "./procedural-discovery-authored-plan.ts"

const sha = (s: string) => new Bun.CryptoHasher("sha256").update(s).digest("hex")
const model = "gemini-decision-2"
const url = "https://generativelanguage.googleapis.com/v1beta/decisions"
type Field = Omit<original.Field, "labels"> & { labels?: Record<string, string> }
export type Study = "initial" | "revision" | "holdout" | "authored"
type Batch = { digest: string; scores: number[]; tokens: number; requests: number; ms: number }
type Links = Record<string, Relation>
type Row = {
  id: string; batches: Batch[]
  before?: { review: boolean; links: Links }
  after?: { review: boolean; links: Links }
  stopped?: string
}
type Ledger = {
  model: string; version: string; bun: string; started: string; finished?: string
  inputs: string; discovery: string; rows: Row[]
}

export async function trial(study: Study, live = false) {
  const authored = study === "authored"
  const holdout = study === "holdout" || authored
  const { hypotheses, families }: { hypotheses: Record<string, string>; families: Record<string, Field[]> } = holdout ? confirmation : original
  const file = Bun.file(import.meta.dir + "/procedural-discovery-" + study + (authored ? "-scores" : "") + ".json")
  const slate = authored ? proposed : Object.entries(hypotheses).map(([id,principle])=>({id,principle}))
  const principles = slate.map(({id, principle}) => ({ id, principle }))
    .sort((a,b) => sha(a.id).localeCompare(sha(b.id)))
  const fields = Object.entries(families).flatMap(([family, fs]) =>
    fs.map((field, i) => ({ ...field, family, id: family + "-" + (i+1) })))
  const source = (name: string) => Bun.file(import.meta.dir + "/" + name).text()
  const inputs = sha([model, url, await source(holdout ? "procedural-discovery-holdout.ts" : "procedural-discovery-cases.ts"),
    ...(authored ? [await source("procedural-discovery-authored.json"), await source("procedural-discovery-authored-plan.ts")] : []),
    await source("procedural-discovery-protocol.md")].join("\0"))
  if (authored) {
    const exposure = (await trial("holdout")).rows.flatMap((r,i)=>r.after!.review ? [i+1] : [])
    if (!Bun.deepEquals(reviewed, exposure) || proposed.some(p=>!reviewed.includes(p.seed)))
      throw Error("Blind author exposure or seed changed")
  }
  const discovery = sha(await source("../../session/discovery.ts"))
  if (live && (study === "initial" || await file.exists())) throw Error("Keep the recorded observations. Use a fresh directory for replication.")
  const ledger: Ledger = live ? {model, version, bun:Bun.version, started:new Date().toISOString(), inputs, discovery,
    rows:fields.map(({id})=>({id,batches:[]}))} : await file.json()
  if (inputs !== ledger.inputs || model !== ledger.model || fields.length !== ledger.rows.length || !live && !ledger.finished)
    throw Error("Changed inputs or incomplete study")
  const layer = live ? DecisionModel.layerFor(endpointTarget({model,url,
    token:await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))})) : undefined
  let remaining = 500_000
  let requests = 0
  async function run(index: number) {
    const row = ledger.rows[index]!, {id, text, prior} = fields[index]!
    if (row.id !== id || row.stopped) throw Error("Incomplete field " + id)
    const events: Event[] = prior ? [{kind:"prompt",text:prior[0]}, {kind:"stop", text:prior[1]}] : []
    events.push({kind:"prompt",text})
    const seen = new Map<string, Batch>()
    const ask: Ask = async (state, questions) => {
      const plan = planRequests(state, questions, {model,format:"gemini"})
      if (plan.oversized.length) throw Error("Oversized input")
      const bodies = plan.requests.map(r => r.body)
      const digest = sha(bodies.join("\0"))
      const hit = seen.get(digest)
      if (hit) return hit.scores
      if (layer) {
        requests += bodies.length
        if (authored && requests > 600) throw Error("Request budget")
        const reserve = bodies.reduce((n,body) => n + Buffer.byteLength(body),0)
        if (remaining < reserve) throw Error("Input budget")
        remaining -= reserve
        const at = performance.now()
        const batch = await Effect.runPromise(Effect.gen(function*() {
          const api = yield* DecisionModel
          const answers = yield* api.ask("synthetic",state,questions)
          const stats = (yield* api.stats).get("synthetic")
          if (!stats || stats.unmetered || !answers.every(Result.isSuccess)) throw Error("Incomplete answers")
          return {digest, scores:answers.map(a=>a.success), requests:stats.requests,
            tokens:stats.inputTokens, ms:Math.round(performance.now()-at)}
        }).pipe(Effect.provide(layer), Effect.timeout(60_000)))
        remaining += reserve - batch.tokens
        row.batches.push(batch)
      }
      const batch = row.batches[seen.size]
      if (!batch || batch.digest !== digest || batch.requests !== bodies.length || !(batch.tokens > 0) ||
          batch.scores.length !== questions.length || !batch.scores.every(s => typeof s === "number" && s >= 0 && s <= 1))
        throw Error("Decision input or answer mismatch for " + id)
      seen.set(digest, batch)
      return batch.scores
    }
    const before = async () => {
      const review = !!await recognize(events, [], ask)
      const lead = await recognize(events, principles, ask)
      const links: Links = {}
      if (lead?.id) links[lead.id] = lead.action === "conflict" ? "conflict" : "support"
      return {review, links}
    }
    const after = async () => {
      // The blind author only saw fields reviewed in the earlier holdout.
      const review = authored ? reviewed.includes(index+1) : await discover(events, ask)
      const assess = study === "initial" ? initial : assessPrinciples
      const relations = await assess(events, principles, ask)
      if (relations.size !== principles.length) throw Error("Missing principle assessments")
      return {review, links:Object.fromEntries([...relations].filter(([,v]) => v !== "unrelated")) as Links}
    }
    const observed = authored ? {before:undefined, after:await after()} :
      index % 2 === 0 ? {before:await before(), after:await after()} : {after:await after(), before:await before()}
    if (live) Object.assign(row, observed)
    if (seen.size !== row.batches.length || !Bun.deepEquals(row.before,observed.before) || !Bun.deepEquals(row.after,observed.after))
      throw Error("Outcome mismatch for " + id)
  }
  if (!live) {
    for (const index of fields.keys()) await run(index)
  } else {
    const save = () => Bun.write(file, JSON.stringify(ledger) + "\n")
    await save()
    for (let i = 0; i < fields.length; i += 4) {
      const group = ledger.rows.slice(i, i+4)
      await Promise.all(group.map((row,j) => run(i+j).catch(() => { row.stopped = "Provider, timeout, budget or invalid batch" })))
      await save()
      if (group.some(row => row.stopped)) throw Error("Interrupted. Keep the partial ledger.")
      console.log("Recorded", i + group.length, "of", fields.length, "fields")
    }
    ledger.finished = new Date().toISOString()
    await save()
  }
  return {...ledger, fields, principles}
}

if (import.meta.main) {
  const study = Bun.argv[2] ?? "holdout"
  if (study !== "initial" && study !== "revision" && study !== "holdout" && study !== "authored") throw Error("Choose a study")
  const live = Bun.argv[3] === "live"
  const ledger = await trial(study, live)
  console.log(live ? "Recorded" : "Replayed", ledger.rows.length, "fields and",
    ledger.rows.reduce((n,row)=>n+row.batches.length,0), "batches")
}
