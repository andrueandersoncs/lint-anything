// AC 2.1–2.3, 3.5. Only "live" sends the synthetic fixtures and drafts to
// Gemini. Re-run the same command to resume. Without "live", verify offline.
import { renameSync, writeFileSync } from "node:fs"
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, type Question } from "../../../src/decision-model.ts"
import { assess } from "../../../session/assessment.ts"
import { advance, restoreIntervention, type State } from "../../../session/state.ts"
import { hash, parseRule, validate } from "../../../session/rules.ts"
import type { Event, Rule, Verdict } from "../../../session/types.ts"
import { tasks } from "./holdout.ts"

const model = "gemini-decision-2", url = "https://generativelanguage.googleapis.com/v1beta/decisions"
const live = Bun.argv[2] === "live"
const settings = { model, url, timeoutMs:5000, workers:4, host:"codex", threshold:0.8,
  seed:23047, draws:10000, usdPerMillionInputs:0.10 } as const
const arms = ["skill","tree"] as const
type Arm = typeof arms[number]
type Author = {task:string; arm:Arm; draft?:string}
type Batch = { scores:(number|null)[]; requests:number|null; tokens:number|null; ms:number }
type Trace = {events:Event[]; applicable:boolean; verdict:Verdict}
const path = (file:string) => import.meta.dir + "/" + file + ".json"
const authors:Author[] = await Bun.file(path("authors")).json()
const draftById = new Map<string, Rule | undefined>()
for (const {task, arm, draft} of authors) {
  const key = task + "/" + arm
  if (!arms.includes(arm) || !tasks.some(t => t.id === task) || draftById.has(key)) throw Error("Unknown or duplicate draft " + key)
  let rule:Rule | undefined
  if (typeof draft === "string" && Buffer.byteLength(draft) <= 32768) {
    try {
      const parsed = parseRule("practice", draft)
      validate([parsed])
      if (parsed.criteria) rule = parsed
    } catch { /* An invalid draft fails every assigned trace. */ }
  }
  draftById.set(key, rule)
}
if (!tasks.length || new Set(tasks.map(t => t.id)).size !== tasks.length ||
    tasks.some(t => !t.traces.length || t.traces.some(trace => trace.events[0]?.kind !== "prompt"))) {
  throw Error("Expected unique, nonempty tasks and an initial prompt in every trace")
}

// Persist each completed batch atomically. Never mix answers from a different
// comparison. Neither the labels nor the assigned arm enter a model request.
const digest = (x:unknown) => new Bun.CryptoHasher("sha256").update(JSON.stringify(x)).digest("hex")
const input = digest({ settings, tasks, authors })
const saved = Bun.file(path("judge"))
type Ledger = { input:string; batches:Record<string,Batch> }
const ledger:Ledger = await saved.exists() ? await saved.json() : { input, batches:{} }
if (ledger.input !== input) throw Error("Judge inputs changed. Preserve the existing run.")
function checkpoint() {
  const temporary = path("judge") + ".partial"
  writeFileSync(temporary, JSON.stringify(ledger))
  renameSync(temporary, path("judge"))
}

const layer = live ? DecisionModel.layerFor(endpointTarget({model, url,
  token:await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))})) : undefined
async function score(key:string, evidence:string, questions:readonly Question[]):Promise<Batch> {
  if (ledger.batches[key]) return ledger.batches[key]
  if (!layer) throw Error("Missing recorded request " + key)
  const start = performance.now()
  const result = await Effect.runPromise(Effect.gen(function*() {
    const api = yield* DecisionModel
    const answers = yield* api.ask("judge", evidence, questions)
    const usage = (yield* api.stats).get("judge")
    return { scores:answers.map(a => Result.isSuccess(a) ? a.success : null),
      tokens:usage && !usage.unmetered ? usage.inputTokens : null, requests:usage?.requests ?? null }
  }).pipe(Effect.provide(layer), Effect.timeout(settings.timeoutMs))).catch(() => ({
    scores:questions.map(() => null), tokens:null, requests:null
  }))
  const batch = { ...result, ms:Math.round(performance.now()-start) }
  ledger.batches[key] = batch
  checkpoint()
  return batch
}
const calls = new Map<string,Promise<Batch>>()
const jobs = tasks.flatMap(task => task.traces.flatMap((trace,index) =>
  arms.map(arm => ({task:task.id, arm, index, trace}))))
async function replay({task, arm, index, trace}:{task:string; arm:Arm; index:number; trace:Trace}) {
  const {events, applicable, verdict} = trace
  const session = hash(JSON.stringify([task,arm,index]))
  const rule = draftById.get(task + "/" + arm)
  const state:State = {events:[], seen:[], active:[]}
  const cache = {model, matches:new Map<string,number>()}
  const disclosures:number[] = [], blocks:number[] = []
  const requests:string[] = []
  let actual:Verdict | null = null, missing = 0
  if (rule) for (const [i,step] of events.entries()) {
    const event = {...step}
    delete event.denied
    if (event.kind === "prompt") cache.matches.clear()
    advance(state, event)
    const followUp = event.kind === "stop" && !!state.stopped
    if (event.kind === "stop") state.stopped = true
    const {reply,decisions} = await assess({host:settings.host, session, event, followUp},
      {session, state, id:hash(session + i), prior:[], revision:i+1}, [rule], async (evidence, questions) => {
        const key = digest({ model, url, evidence, questions })
        requests.push(key)
        if (!calls.has(key)) calls.set(key,score(key,evidence,questions))
        const {scores} = await calls.get(key)!
        if (scores.length !== questions.length || scores.some(p => p !== null && !(Number.isFinite(p) && p >= 0 && p <= 1))) {
          throw Error("Invalid scores for " + key)
        }
        missing += scores.filter(s => s === null).length
        return scores.map(p => p ?? undefined)
      }, model, cache, {match:settings.threshold, verdict:settings.threshold})
    if (reply.guidance) disclosures.push(i)
    if (reply.block) blocks.push(i)
    actual = decisions[0]!.verdict
    // Keep the next prefix identical across arms after a predicted denial.
    if (event.kind === "request") restoreIntervention(state, !!step.denied)
  }
  const kind = events.at(-1)!.kind
  const expectedBlock = verdict === "violation" && (kind === "request" || kind === "stop")
  const correctBlock = expectedBlock && blocks.includes(events.length-1)
  const falseBlocks = blocks.length - Number(correctBlock)
  const timely = disclosures[0] === 0
  const exact = !!rule && !missing && timely === applicable && actual === verdict &&
    !falseBlocks && correctBlock === expectedBlock
  return {task, arm, index, valid:!!rule, applicable, verdict, actual, timely, disclosures, blocks,
    expectedBlock, correctBlock, falseBlocks, missing, exact, requests}
}

type Row = Awaited<ReturnType<typeof replay>>
const rows:Row[] = []
let next = 0
await Promise.all(Array.from({length:settings.workers}, async () => {
  while (next < jobs.length) {
    const i = next++
    rows[i] = await replay(jobs[i]!)
  }
}))
if (Object.keys(ledger.batches).length !== calls.size) throw Error("Unused recorded answers")
if (live) checkpoint()

const sum = (values:number[]) => values.reduce((a,b) => a+b,0)
const ratio = (n:number,d:number) => ({ count:n, of:d, rate:d ? n/d : null })
function usage(batches:Batch[]) {
  const tokens = sum(batches.map(b => b.tokens ?? 0))
  const unavailable = batches.filter(b => b.tokens === null).length
  return { batches:batches.length, reportedRequests:sum(batches.map(b => b.requests ?? 0)),
    missingRequests:batches.filter(b => b.requests === null).length,
    questions:sum(batches.map(b => b.scores.length)),
    unanswered:sum(batches.map(b => b.scores.filter(s => s === null).length)),
    reportedTokens:tokens, unmeteredBatches:unavailable,
    estimatedUSD:unavailable ? null : tokens * settings.usdPerMillionInputs / 1e6 }
}
function summarize(group:Row[]) {
  const n = (f:(r:Row)=>boolean) => group.filter(f).length
  const relevant = n(r=>r.applicable), tp = n(r=>r.applicable && r.timely)
  const interventions = n(r=>r.correctBlock)
  const falseBlocks = sum(group.map(r=>r.falseBlocks))
  return {
    exact:ratio(n(r=>r.exact), group.length),
    invalidTraces:n(r=>!r.valid), incompleteTraces:n(r=>!!r.missing),
    disclosureRecall:ratio(tp,relevant), disclosurePrecision:ratio(tp,n(r=>r.timely)),
    falseDisclosures:ratio(n(r=>!r.applicable && !!r.disclosures.length),group.length-relevant),
    late:n(r=>r.applicable && !r.timely && !!r.disclosures.length),
    duplicate:n(r=>r.disclosures.length > 1),
    interventionRecall:ratio(interventions,n(r=>r.expectedBlock)),
    interventionPrecision:ratio(interventions,interventions + falseBlocks), falseBlocks,
    falseInterventions:ratio(n(r=>!r.expectedBlock && !!r.falseBlocks),n(r=>!r.expectedBlock)),
    passRecall:ratio(n(r=>r.verdict==="pass" && r.actual==="pass"),n(r=>r.verdict==="pass")),
    falsePasses:n(r=>r.verdict!=="pass" && r.actual==="pass"),
    abstentions:n(r=>r.actual==="inconclusive"),
    // Per-arm usage estimates if the calls had been made without shared answers.
    projected:usage(group.flatMap(r=>r.requests.map(k=>ledger.batches[k]!)))
  }
}
const pairs = tasks.map(({id}) => {
  const armScore = (arm:Arm) => summarize(rows.filter(r=>r.task===id && r.arm===arm)).exact
  const skill = armScore("skill"), tree = armScore("tree")
  return {id, skill, tree, difference:tree.rate! - skill.rate!}
})
const mean = (values:number[]) => sum(values)/values.length
let seed:number = settings.seed
const sample = () => pairs[Math.floor((seed = seed * 16807 % 2147483647) / 2147483647 * pairs.length)]!
const draws = Array.from({length:settings.draws},() => mean(pairs.map(()=>sample().difference))).sort((a,b)=>a-b)
const paired = { meanSkill:mean(pairs.map(p=>p.skill.rate!)), meanTree:mean(pairs.map(p=>p.tree.rate!)),
  treeMinusSkill:mean(pairs.map(p=>p.difference)),
  ci95:[draws[Math.ceil(draws.length*0.025)-1],draws[Math.ceil(draws.length*0.975)-1]],
  improved:pairs.filter(p=>p.difference>0).length, regressed:pairs.filter(p=>p.difference<0).length }
const summary = { input, settings, usage:usage(Object.values(ledger.batches)), paired,
  arms:Object.fromEntries(arms.map(arm => [arm, {
    validDrafts:ratio(tasks.filter(t=>!!draftById.get(t.id+"/"+arm)).length,tasks.length),
    ...summarize(rows.filter(r=>r.arm===arm))
  }])) }
const results = JSON.stringify({ ...summary, pairs, rows })
const file = Bun.file(path("results"))
if (await file.exists()) {
  if (await file.text() !== results) throw Error("Results differ from the original run")
} else if (live) await Bun.write(file,results)
else throw Error("Missing results.json for verification")
console.log(JSON.stringify({...summary, pairs},null,2))
