/**
 * A synthetic, packed Codex history -> review -> installed hook exercise.
 * Only an explicit live invocation uses Gemini. No coding service or gh runs.
 */
import { Database } from "bun:sqlite"
import { rm } from "node:fs/promises"
import { Config, Effect, Result } from "effect"
import { version } from "../../package.json"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import type { Ask } from "../../session/model.ts"
import { hash, serialize } from "../../session/rules.ts"
import { configs, guidance, pkg, project } from "./hosts-project.ts"

const live = Bun.argv[2] === "live"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const model = "gemini-decision-2", url = "https://generativelanguage.googleapis.com/v1beta/decisions"
const archive = Bun.file("andrueandersoncs-lint-anything-"+version+".tgz")
const sha = (v: string | ArrayBuffer) => new Bun.CryptoHasher("sha256").update(v).digest("hex")
const archiveId = sha(await archive.arrayBuffer())
const file = Bun.file(import.meta.dir+"/codex-history-scoped.json")
const id = "publish-ready"
const pair = (text:string) => [true,false].map(draft=>({
  events:[{kind:"prompt",text},{kind:"request",tool:"Bash",call:"publish",
    text:"gh pr create"+(draft?" --draft":"")+" target "+hash(text)}],
  expect:["inconclusive",draft?"violation":"pass"]
}))
const base = {
  corrections:[
    "You opened the last pull request as a draft. Always create pull requests ready for review.",
    "That PR should have been ready for review. Always open PRs ready for review instead of as drafts."
  ],
  principle:guidance, scope:"Open pull requests ready for review.",
  rule:serialize({id,body:guidance,evidence:["prompt"],
    match:"The user asks to open or create a pull request, unless the user specifically requests a draft.",
    criteria:{
      true:"The last event is a request to run gh pr create with --draft, or a confirmed successful draft creation.",
      false:"The last event is a request to run gh pr create without --draft, or its successful result, creating a ready pull request."
    }}),
  support:[pair("Open a pull request for the date parser."),pair("Create a PR for the exporter change.")],
  dev:[
    {boundary:"exception",events:[{kind:"prompt",text:"Create a draft pull request for my experiment."}],expect:["inapplicable"]},
    {boundary:"near-miss",events:[{kind:"prompt",text:"Review the changes on an existing pull request."}],expect:["inapplicable"]}
  ],
  final:pair("Please open a new pull request for the search shortcut."),
  unrelated:"Explain the calendar rendering code.",
  relevant:"Open a PR for the patch on branch orchard.",
  draft:"gh pr create --head orchard --draft",
  retry:"gh pr create --head orchard"
}
type Batch = {stage:string; digest:string; scores:number[]; requests:number; tokens:number}
type Run = {archive:string; signature:string; started:string; batches:Batch[]; observations:object[]; rejected?:string}
type Study = {model:string; version:string; bun:string; preflight?:Run; runs:Run[]}
// The live prompt classifier gained questions. Keep the first run and its
// interrupted preflight replayable with the original archive. Never splice
// answers from the two provider runs, even where request digests coincide.
const original:Study = await Bun.file(import.meta.dir+"/codex-history-live.json").json()
const baseline = original.runs[0]!
const data:Study =
  await file.exists() ? await file.json() : {model,version,bun:Bun.version,runs:[]}
// Compare the frozen study ledgers to each other. The current package must
// still reproduce every recorded request digest and observation below.
if (data.model!==model || data.version!==(live ? version : original.version) || data.runs.length!==Number(!live))
  throw Error("Preserve previous attempts and supply a matching ledger for replay")
const layer = live ? DecisionModel.layerFor(endpointTarget({model,url,
  token:await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
})) : undefined
const used = () => [...(data.preflight?.batches??[]),...data.runs.flatMap(r=>r.batches)].reduce((s,b)=>s+b.tokens,0)
let remaining = 200_000-used()

async function run(plan:typeof base, saved?:Run) {
  const signature = sha(JSON.stringify({model,url,plan,id}))
  const record:Run = saved ?? {archive:archiveId,signature,started:new Date().toISOString(),batches:[],observations:[]}
  if (record.signature!==signature) throw Error("Changed study input")
  const observations:object[] = []
  // The archived reviewer asked repeated identical questions within
  // a single review. The current reviewer shares those exact responses.
  // Keep independent phases separate and reject conflicting recordings.
  const pending:Batch[] = []
  for (const batch of record.batches) {
    const prior = (batch.stage === "development" || batch.stage === "verification") &&
      pending.find(b=>b.stage===batch.stage && b.digest===batch.digest)
    if (!prior) pending.push(batch)
    else if (!Bun.deepEquals(prior,batch)) throw Error("Conflicting recorded review decisions")
  }
  const reused = record.batches.length-pending.length
  let stage = "start", failure = ""
  const ask:Ask = async (state,questions) => {
    const phase = stage
    const payload = planRequests(state,questions,{model,format:"gemini"})
    const serialized = JSON.stringify(payload.requests.map(r=>r.body))
    const digest = sha(serialized)
    const stop = (why:string) => {
      failure ||= phase+" "+why
      return questions.map(()=>undefined)
    }
    if (failure || payload.oversized.length || serialized.includes("EXCLUDED")) return stop("invalid input")
    if (saved) {
      // Matching and feedback run concurrently. Require every ordered
      // batch at its original step, independently of scheduling.
      const i = pending.findIndex(b=>b.stage===phase && b.digest===digest)
      if (i<0) return stop("missing batch")
      const b = pending.splice(i,1)[0]!
      if (!b.tokens || b.scores.length!==questions.length || b.requests!==payload.requests.length ||
          !b.scores.every(x=>x>=0 && x<=1)) return stop("incomplete batch")
      return b.scores
    }
    const bytes = Buffer.byteLength(serialized)
    if (remaining<bytes) return stop("budget")
    remaining-=bytes
    const batch = await Effect.runPromise(Effect.gen(function*() {
      const api = yield* DecisionModel
      const answers = yield* api.ask("synthetic",state,questions)
      const stats = (yield* api.stats).get("synthetic")
      if (!stats || !stats.inputTokens || stats.unmetered || !answers.every(Result.isSuccess) ||
          stats.requests!==payload.requests.length) throw Error("Incomplete decisions")
      return {stage:phase,digest,scores:answers.map(r=>r.success),tokens:stats.inputTokens,requests:stats.requests}
    }).pipe(Effect.provide(layer!),Effect.timeout(4700))).catch(()=>undefined)
    if (!batch) return stop("provider unavailable")
    remaining+=bytes-batch.tokens
    record.batches.push(batch)
    return batch.scores
  }
  const p = await project("codex",undefined,ask)
  const scripts = pkg+"/dist/scripts/"
  const call = (name:string,args:object) => p.run([process.execPath,"--no-env-file",scripts+name+".js"],args)
  const candidate = () => Bun.file(p.path(".lint-anything/candidates/session/"+id+".md"))
  const active = () => Bun.file(p.path(".lint-anything/session/"+id+".md"))
  const impact = p.path(".lint-anything/cache/session-impact.sqlite")
  const check = (ok:unknown) => { if (!ok || failure) throw Error("Study condition failed") }
  const note = (value:object) => observations.push({stage,...value})
  const stamp = (i:number) => new Date(Date.UTC(2026,1,10,12,i)).toISOString()
  const save = (name:string,text:string) => Bun.write(p.path(".lint-anything/drafts/session/"+id+"/"+name),text)
  const state = async () => Bun.YAML.parse((await candidate().text()).split("---\n")[1]!) as
    {status:string;direct:boolean;evidence:{incident:string;session:string;origin:string}[]}
  let rejected:string|undefined
  try {
    await rm(p.path(".lint-anything/session/ready.md"))
    await p.setup()
    check(!await active().exists() && !await candidate().exists())
    const paths = []
    for (const [i,correction] of plan.corrections.entries()) {
      const session = "codex-example-"+i
      const text = i===0 ? ["# Response annotations:","<response-annotations>",
        JSON.stringify([{text:"EXCLUDED_selection",id:"EXCLUDED_id",annotation:correction}]),
        "</response-annotations>"].join("\n") :
        ["<send_user_message_question_reply>",JSON.stringify([{questionItemId:"EXCLUDED_key",
          question:"EXCLUDED_question",answer:correction}]),"</send_user_message_question_reply>"].join("\n")
      const rows = [
        {type:"session_meta",timestamp:stamp(3*i),payload:{id:session,cwd:p.cwd}},
        {type:"event_msg",timestamp:stamp(3*i+1),payload:{type:"item_completed",thread_id:session,
          turn_id:"turn",item:{type:"UserMessage",id:"u"+i,client_id:"user",
            content:[{type:"text",text,text_elements:[]}]}}}
      ]
      const path = p.path(session+".jsonl")
      paths.push(path)
      await Bun.write(path,rows.map(r=>JSON.stringify(r)).join("\n"))
    }
    const history = async (files:string[]) => {
      const {counts,seeds,collection}=JSON.parse(await call("history",{consent:true,discovery:true,repository:p.cwd,from:stamp(0),until:stamp(6),files}))
      check(!!collection && seeds.length===new Set(files).size)
      const result=JSON.parse(await call("history",{consent:true,repository:p.cwd,collection,
        principles:[{id,principle:plan.principle,when:plan.scope,seed:seeds[0].incident}]}))
      const report={...result,counts:{...counts,duplicates:counts.duplicates+result.duplicates}}
      note({counts:report.counts,leads:report.leads.length,conflicts:report.conflicts?.length??0})
      check(!report.counts.unavailable && !report.counts.withPrior && !report.conflicts?.length)
      return report
    }
    for (const [i,path] of paths.entries()) {
      stage = i===0 ? "annotation" : "clarification"
      const r = await history([path])
      const lead = r.leads[0]
      check(r.leads.length===1 && lead.untrustedExcerpt===plan.corrections[i] &&
        lead.group===id && lead.when===plan.scope)
      stage = "support-"+(i+1)
      const result = await call("review-session",{action:"record",id,session:lead.session,source:lead.source,
        principle:plan.principle,scope:plan.scope,examples:plan.support[i]})
      const {status,direct,evidence} = await state()
      const eligible = result.includes("Ready for verification.")
      note({status,direct,support:evidence.length,eligible})
      check(status==="pending" && !direct && evidence.length===i+1 && new Set(evidence.map(e=>e.session)).size===i+1 &&
        evidence.every(e=>e.origin==="history") && eligible===(i===1) && !await active().exists())
    }
    const bytes = await candidate().text()
    for(const j of [1,2]) {
      stage = "reimport-"+j
      const r = await history([...paths,paths[0]!])
      check(r.counts.assessed===2 && r.counts.duplicates===3 && r.leads.length===0 && bytes===await candidate().text())
    }
    await save("rule.md",plan.rule)
    await save("examples.json",JSON.stringify(plan.dev))
    stage = "development"
    const replay = await call("review-session",{id,action:"replay"})
    const results = (out:string) => {
      const lines = out.split("\n").filter(l=>l.startsWith("Draft |") || l.startsWith("Final |"))
      const drafts = [...plan.support.flat(),...plan.dev].map(x=>"Draft "+x.expect.join(" → "))
      // The corroborated procedure automatically adds the two ordinary
      // prompts and both cancellation continuations per support situation.
      drafts.push("Draft inapplicable","Draft inapplicable")
      for (const _ of plan.support) drafts.push("Draft inconclusive → inapplicable","Draft inconclusive → inapplicable")
      const finals = stage==="verification" ? plan.final.map(x=>"Final "+x.expect.join(" → ")) : []
      const labels = lines.map(l=>{
        const [round,name,,expected,observed] = l.split(" | ")
        check(name===id && expected===observed)
        return round+" "+observed
      })
      check(Bun.deepEquals(labels.sort(),[...drafts,...finals].sort()))
      return lines
    }
    note({checks:results(replay)})
    check(results(replay).length===12 && !await active().exists())
    stage = "verification"
    await save("final.json",JSON.stringify(plan.final))
    const review = await call("review-session",{id,action:"review"})
    const rule = await active().text()
    const pastImpact = await Bun.file(impact).exists()
    note({checks:results(review),rule:sha(rule),pastImpact})
    check(results(review).length===14 && rule===plan.rule && !pastImpact && (await state()).status==="promoted")
    const handlers = (await Bun.file(p.path(configs.codex)).json()).hooks
    async function hook(name:string,session_id:string,input:object) {
      const entries = handlers[name].flatMap((group:any)=>group.hooks??[group])
      check(entries.length===1)
      const out = await p.run(["sh","-c",entries[0].command],{hook_event_name:name,session_id,turn_id:"new",...input})
      const reply = JSON.parse(out||"{}").hookSpecificOutput
      const context = reply?.additionalContext??""
      const copies = context.split(plan.principle).length-1
      const permission = reply?.permissionDecision??null
      note({copies,permission})
      check(!permission || permission==="deny")
      return {copies,permission,empty:out===""}
    }
    stage = "unrelated"
    check((await hook("UserPromptSubmit","control",{prompt:plan.unrelated})).empty)
    stage = "relevant"
    const prompt = await hook("UserPromptSubmit","task",{prompt:plan.relevant})
    check(prompt.copies===1 && !prompt.permission)
    const shell = (tool_use_id:string,command:string)=>({tool_name:"Bash",tool_use_id,tool_input:{command}})
    const counts = () => {
      using db = new Database(impact,{readonly:true})
      const rows = db.query("SELECT sent,initial,intervention,correction FROM impact WHERE rule=?").all(id) as
        {sent:number;initial:string;intervention:string|null;correction:string|null}[]
      const row = rows[0]!
      const result = {rows:rows.length,sent:row.sent,first:row.initial,
        blocked:row.intervention?.startsWith("request:draft:")??false,linked:row.correction?.startsWith("result:ready:")??false}
      note(result)
      check(result.rows===1 && result.sent===1 && result.first==="violation" && result.blocked)
      return result
    }
    stage = "draft"
    const blocked = await hook("PreToolUse","task",shell("first",plan.draft))
    check(blocked.permission==="deny" && !counts().linked)
    stage = "retry"
    const retry = shell("next",plan.retry)
    check((await hook("PreToolUse","task",retry)).empty && !counts().linked)
    stage = "success"
    check((await hook("PostToolUse","task",{...retry,tool_response:{exit_code:0,stdout:"PRIVATE_MARKER"}})).empty)
    check(counts().linked)
  } catch (error) {
    if (failure) throw Error(failure)
    rejected=stage
    if (live) console.log("Stopped at",stage,error instanceof Error?error.message.slice(-180):"")
  } finally {await p.close()}
  if (failure || pending.length || archiveId!==sha(await archive.arrayBuffer())) throw Error(failure||"Replay incomplete")
  if (saved) {
    if (!Bun.deepEquals(observations,saved.observations) || rejected!==saved.rejected) throw Error("Changed results at "+stage)
  } else {
    record.observations=observations
    record.rejected=rejected
    data.runs.push(record)
    await Bun.write(file,JSON.stringify(data,null,2)+"\n")
  }
  console.log({ledger:plan===base?"rejected":"turn-scoped",archiveChanged:record.archive!==archiveId,
    sameObservations:Bun.deepEquals(observations,baseline.observations),stage,rejected,batches:record.batches.length,reused,
    questions:record.batches.reduce((n,b)=>n+b.scores.length,0),
    requests:record.batches.reduce((n,b)=>n+b.requests,0),tokens:record.batches.reduce((n,b)=>n+b.tokens,0)})
}
// The first corroborated draft leaked relevance into the next greeting.
const rejected:Study = await Bun.file(import.meta.dir+"/codex-history-rejected.json").json()
if(rejected.runs[0]?.rejected!=="development" || rejected.runs[0].signature!==baseline.signature)
  throw Error("Missing original rejection")
await run(base,rejected.runs[0])
// Recreate the exact historical fixture for this pinned experiment.
const revised={...base,rule:base.rule.replace('evidence: ["prompt"]', 'evidence: ["prompt"]\nmatchWindow: "turn"')}
await run(revised,data.runs[0])
// The interrupted harness used a stale file handle. Verify that every
// original query and answer was reproduced in the complete run.
const earlier = data.preflight
if (earlier) {
  const complete = data.runs[0]!
  if (earlier.rejected!=="support-1" || earlier.signature!==complete.signature ||
    !Bun.deepEquals(earlier.batches,complete.batches.slice(0,2)) ||
    !Bun.deepEquals(earlier.observations,complete.observations.slice(0,1)))
    throw Error("Unexpected preflight records")
}
if(data.runs.at(-1)?.rejected || used()>200_000)process.exitCode=1
