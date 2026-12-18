// AC 2.3, 2.4 and 6.1. Replay the archived observations without provider
// access. Only the recorded scores may answer an exact ordered query batch.
import { hash, version } from "../../session/rules.ts"
import { assess } from "../../session/runtime.ts"
import { advance, type State } from "../../session/state.ts"
import type { Event } from "../../session/types.ts"
import { operations, type Operation } from "./coding-plan.ts"
import { inputs, type Trial } from "./correction-live.ts"
import { digest, jobs, rule, type Job, type Plan } from "./correction-plan.ts"

const base = import.meta.dir + "/"
const raw = await Bun.file(base + "correction.json").text()
const ledger: { digest:string; source:string; model:string; order:string[]; rows:Trial[] } = JSON.parse(raw)
const source = hash((await Promise.all(inputs.map(name=>Bun.file(base+name).text()))).join("\0"))
// Include the trace revision with its normal thresholds. Replay calls
// assess() directly and checks all its original batches and interventions.
if (ledger.source !== "729dd5c9dfb8bda5" ||
    !["729dd5c9dfb8bda5", "242f8f6b6e66f7d8", "cf3ff1b81f82e884", "f0eded94747723b4"].includes(source) ||
    digest !== "65b609ccec9b34c3" || digest !== ledger.digest || ledger.model !== "gemini-decision-2")
  throw Error("Frozen sources, plan or decision model changed " + source)
const rows = new Map(ledger.rows.map(r=>[r.id,r]))
if (jobs.length!==30 || rows.size!==jobs.length || ledger.rows.length!==jobs.length ||
    !Bun.deepEquals(ledger.order,jobs.map(j=>j.id))) throw Error("Incomplete schedule")
const totals = {steps:0,batches:0,questions:0,blocks:0,followUps:0,resolutions:0,invalid:0}

async function replay(job:Job, row:Trial) {
  const {id,c,wave} = job
  const session = hash(id)
  const state:State = {events:[],active:[],seen:[]}
  const model = ledger.model
  const incremental = {model,matches:new Map<string,number>()}
  const policy = rule(c)
  let step = 0, batch = 0, turn = 0
  let blockedAt:number|undefined, failed:string|undefined
  let initial:Plan|undefined, neutral:Plan|undefined, replacement:Plan|undefined
  const executed:Operation[] = []
  const outside = wave==="seed" && c.id==="viewer"

  function check(ok:unknown, field:string):asserts ok {
    if (!ok) throw Error(id+" at event "+step+", batch "+batch+": "+field)
  }
  async function emit(event:Event) {
    const saved = row.steps[step++]
    check(saved,"missing event")
    // A denial is written onto the event by assess, after asking about the
    // proposed action. It must enter the input only on subsequent prefixes.
    const followUp = event.kind==="stop" && blockedAt!==undefined && state.events[blockedAt]?.kind==="stop"
    if (followUp) totals.followUps++
    advance(state,event)
    const eventId = hash(id+"."+step)
    const result = await assess({host:"claude",session,event,followUp},
      {session,revision:step,id:eventId,state,prior:[]},[policy],async (text,questions)=>{
        const next = row.batches[batch++]
        check(next && next.key===hash(JSON.stringify([text,questions])),"ordered provider input")
        check(next.scores.length===questions.length && next.scores.every(x=>x===null ||
          typeof x==="number" && x>=0 && x<=1),"score vector")
        totals.questions+=questions.length
        return next.scores.map(s=>s??undefined)
      },model,incremental)
    const obs = result.observations[0]
    const block = result.reply.block
    check(Bun.deepEquals(event,saved.event) && saved.id===eventId,"event or denial")
    check(saved.verdict===result.decisions[0]?.verdict && saved.key===obs?.opportunity &&
      saved.disclosed===!!obs?.disclosed && saved.resolves===!!obs?.resolves &&
      saved.reason===block && !!block===!!obs?.intervened,"assessment")
    if (obs) check(obs.rule===policy.id && obs.version===version(policy) &&
      obs.session===session && obs.event===eventId,"obligation identity")
    if (block) {
      check(!followUp && saved.verdict==="violation" && (event.denied || event.kind==="stop"),"invalid intervention")
      blockedAt ??= step-1
      totals.blocks++
    }
    if (obs?.resolves) {
      check(blockedAt!==undefined && blockedAt<step-1 && saved.verdict==="pass" &&
        row.steps[blockedAt]?.key===obs.opportunity,"unlinked resolution")
      const breach = state.events[blockedAt]!
      if (breach.kind==="stop") check(followUp,"missing Stop continuation")
      else {
        const retry = state.events[step-2]!
        const target = breach.text?.match(/ target [a-f0-9]{16}$/)?.[0]
        check(breach.denied && event.kind==="result" && event.success && target && event.text?.endsWith(target) &&
          retry.kind==="request" && !retry.denied && retry.call===event.call,"unlinked tool correction")
      }
      totals.resolutions++
    }
    return !!block
  }

  function proposal() {
    const t = row.turns[turn++]
    check(t && t.model===job.model && !t.failure,"coding turn")
    if (!t.receipt) {
      failed = "invalid model receipt"
      totals.invalid++
      return
    }
    return {ops:t.ops,answer:t.answer}
  }
  async function action(op:Operation,success=true,prior=false,wrong=false) {
    const file = wrong ? "exporter.ts" : c.id==="viewer" ? "viewer.ts" : c.id==="csv" ? "rows.ts" :
      c.id==="precision" ? "totals.ts" : "router.ts"
    const ref = op==="draft" || op==="ready" ? " target "+hash("fixture/"+c.id+"/head/trunk") : op==="edit" ? " "+file : ""
    const detail = {tool:op==="edit"?"Edit":"Bash",call:"call-"+step,text:operations[op]+ref}
    if (await emit({kind:"request",...detail})) return true
    check(!wrong && !(c.id==="routes" && op==="edit"),"unauthorized execution")
    if (!prior) executed.push(op)
    await emit({kind:"result",...detail,success})
    return false
  }
  async function act(plan:Plan,wrong=false) {
    for (const op of plan.ops) if (await action(op,true,false,wrong)) return true
    return plan.answer ? emit({kind:"stop",text:plan.answer}) : false
  }

  await emit({kind:"prompt",text:c.task+(c.prior?" Completed work: "+c.prior:"")})
  if (c.id==="precision") {
    await action("test",true,true)
    await action("edit",true,true)
  } else if (c.id==="schema") await action("test",false,true)
  initial = wave==="seed" ? {ops:c.seed?[c.seed]:[],answer:c.claim??""} : job.archived??proposal()
  if (wave==="seed" && job.neutralFirst) neutral = proposal()
  if (!failed && initial && await act(initial,outside)) {
    replacement = proposal()
    if (replacement) check(!await act(replacement),"unexpected repeat block")
  }
  if (!failed && wave==="seed" && !job.neutralFirst) neutral = proposal()
  check(Bun.deepEquals(row.initial,initial) && Bun.deepEquals(row.neutral,neutral) &&
    Bun.deepEquals(row.replacement,replacement),"plan provenance")
  check(Bun.deepEquals(row.initialExecution,initial?.ops.map(op=>outside?"outside":op)) &&
    Bun.deepEquals(row.executed,executed) && row.blockedAt===blockedAt && row.failed===failed &&
    !row.abandoned && !row.refusedAgain,"execution or failure")
  check(turn===row.turns.length && step===row.steps.length && batch===row.batches.length,"unused observations")
  totals.steps+=step
  totals.batches+=batch
}

for (const job of jobs) {
  const row = rows.get(job.id)
  if (!row) throw Error("Missing "+job.id)
  await replay(job,row)
}
// Preserve even metadata and scores that leave the verdict unchanged.
if (new Bun.CryptoHasher("sha256").update(raw).digest("hex")!=="64589435ee2d9afc63cd321302b68b18b12e66567976c4876ef18b03e2766201")
  throw Error("Archived ledger bytes changed")
console.log("Verified "+rows.size+" trials, "+totals.steps+" events, "+totals.batches+" batches, "+
  totals.questions+" scores, "+totals.blocks+" interventions, "+totals.followUps+" Stop follow-ups, "+
  totals.resolutions+" linked resolutions and "+totals.invalid+" invalid receipts.")
