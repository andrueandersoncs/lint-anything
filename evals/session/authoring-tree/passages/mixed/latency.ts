// AC 3.1. Only "live" runs fresh packaged hooks and contacts Gemini.
// Time process launch through exit. Setup and trace inspection are outside the clock.
import { previous, beforeEndorsements, reference } from "../reference.ts"
import { practiceScope } from "../../../../../session/learning.ts"
import { hash } from "../../../../../session/rules.ts"
import type { TraceEvent } from "../../../../../timeline/trace-types.ts"
import type { ModelTrace } from "../../../../../src/model-trace.ts"
import { pkg, project } from "../../../hosts-project.ts"
import { model, random, url } from "../../../incremental-plan.ts"
import { live, save } from "../../decision.ts"
import { eligibility } from "../../eligibility.ts"

const path = (name:string) => import.meta.dir + "/" + name + ".json"
const read = (name:string) => Bun.file(path(name)).json()
const approvals = Bun.argv[3]==="approvals"
const base = approvals ? beforeEndorsements : previous
const diagnostic = Bun.argv[3]==="diagnose"
const confirm = Bun.argv[3]==="confirmation"
const direct = confirm || Bun.argv[3]==="direct"
const output = diagnostic ? "direct/confirmation/timeout" : confirm ? "direct/confirmation/timing" : direct ? "direct/timing" : approvals ? "approval-timing" : "latency"
const ids = new Set((await read("approval-cases")).map((c:{id:string})=>c.id))
const cases = approvals ? [...await read("final")].filter(c=>ids.has(c.id)) :
  [...await read("../invites"), ...await read("../offers")].filter(c=>c.eligible)
const prior = approvals ? [...await read("final-results")].filter(r=>ids.has(r.id)).map(r=>({id:r.id,after:r.after.invited})) :
  [...await read("../invitations"), ...await read("../offer-results")].filter(r=>r.eligible)
type Result = {id:string; eligible:boolean; before:{invited:boolean}; after:{invited:boolean}}
const development:Result[] = approvals ? [...await read("endorsements")].map(r=>({...r,eligible:true,before:{invited:false}})) :
  await read("development")
const plan = cases.map(({id,request,annotations},i) => {
  const prompt = "<response-annotations>"+JSON.stringify(annotations)+"</response-annotations>\n## My request:\n"+request
  const expected = development.find(r=>r.id===id && r.eligible)
  if (prior[i]?.id!==id || expected?.before.invited!==prior[i].after || typeof expected?.after.invited!=="boolean")
    throw Error("Missing or changed comparison "+id)
  return {id, prompt, first:i%2 ? "after" : "before", digest:hash(prompt), expected}
})
if (approvals ? cases.length!==10 || plan.some(p=>!p.expected.after.invited) :
    hash(JSON.stringify(cases))!=="55ab7c0fb42003b6" || prior.filter(r=>r.after).length!==9)
  throw Error("Changed development panel")

if (direct) {
  const targets = new Set((await read("direct/methods")).map((c:{id:string})=>c.id))
  for (const {id,request,annotations} of await read("final")) {
    if (!targets.has(id)) continue
    const prompt = "<response-annotations>"+JSON.stringify(annotations)+"</response-annotations>\n## My request:\n"+request
    plan.push({id,prompt,first:plan.length%2 ? "after" : "before",digest:hash(prompt),
      expected:{id,eligible:true,before:{invited:false},after:{invited:true}}})
  }
  if (plan.length!==21) throw Error("Missing direct cases")
}

// Fixed six paired probes of a deadline failure, kept separate from eligibility.
if (diagnostic) {
  const affected = plan.find(p=>p.id==="spruce")!
  plan.splice(0,plan.length,...Array.from({length:6},(_,i)=>({...affected,first:i%2?"before":"after"})))
}

async function measure(bundle:Uint8Array, script:string, id:string, prompt:string) {
  const p = await project("codex")
  try {
    const scripts = pkg+"/skills/lint-anything/scripts/"
    if (script==="reference") await Bun.write(p.path(scripts+"reference.js"),bundle)
    Object.assign(p.env,{LINT_ANYTHING_MODEL:model,LINT_ANYTHING_ENDPOINT:url,
      LINT_ANYTHING_API_KEY:process.env.GEMINI_API_KEY || process.env.LINT_ANYTHING_API_KEY,
      NO_PROXY:new URL(url).hostname, HTTP_PROXY:"", HTTPS_PROXY:""})
    const inspect = (code:string,data?:unknown) => p.run([process.execPath,"--no-env-file","-e",
      `import {changeTrace,readTraces} from "./${pkg}/timeline/trace-store.ts";`+code],data)
    await inspect('changeTrace({action:"capture",enabled:true,days:1})')
    const session_id = script+id
    const session = hash("codex:"+session_id)
    const start = performance.now()
    const reply = await p.run([process.execPath,"--no-env-file",scripts+script+".js","codex"],
      {session_id,turn_id:"first",hook_event_name:"UserPromptSubmit",prompt}).catch(()=>null)
    const ms = Math.round((performance.now()-start)*100)/100
    const handles = [...(reply??"").matchAll(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/g)]
    const {events,usable}:{events:TraceEvent[],usable:boolean} = JSON.parse(await inspect(`
      import {peek,withCache} from "./${pkg}/timeline/private-cache.ts"
      const {session,scope,source} = await Bun.stdin.json()
      const seed = source && withCache("read",db=>peek(db,scope,source))
      console.log(JSON.stringify({events:readTraces(session), usable:seed?.session===session &&
        seed.origin==="live" && seed.action==="candidate" && seed.passages?.length>1}))`,
      {session,scope:practiceScope(session),source:handles[0]?.[2]}))
    const event = events[0]
    const errors = [...event?.modelErrors??[]]
    const batches = event?.steps.filter(s=>s.kind==="model") as unknown as ModelTrace[] | undefined
    if (reply===null) errors.push("Hook failed")
    if (events.length!==1 || event?.kind!=="prompt" || event.skipped || event.incomplete) errors.push("Missing or incomplete trace")
    if (!batches?.some(b=>b.questions.some(q=>q.instructions.startsWith("Live restriction:"))))
      errors.push("Missing learning decision")
    if (batches?.some(b=>b.providers.some(p=>p.model!==model || p.cached.length))) errors.push("Wrong model or cache hit")
    if (event?.unmetered || !event?.tokens || !event.requests) errors.push("Missing usage")
    if (event?.blocked || event?.interventions?.length) errors.push("Intervention")
    const invited = handles.length===1 && handles[0]?.[1]===session && usable && !!reply?.includes("Session practices:")
    const offers = event?.steps.find(s=>s.kind==="offers")
    if (offers?.artifact || reply?.includes("Session token ")) errors.push("Unexpected file suggestion")
    if (offers?.session!==invited || !!handles.length!==invited || reply?.includes("Session learning:")) errors.push("Invalid invitation")
    const timeout = errors.some(e=>/timeout|interrupted/i.test(e)) || (!!errors.length && ms>=5000)
    const stages = diagnostic ? batches?.map(b=>({source:b.source,check:b.questions[0]?.instructions.split(":")[0],
      ms:b.ms,status:b.status,attempts:b.providers.flatMap(p=>p.requests.flatMap(r=>r.attempts.map(a=>a.ms)))})) : undefined
    return {ms,invited,stages,requests:event?.requests??null,questions:event?.questions??null,tokens:event?.tokens??null,timeout,errors}
  } finally { await p.close() }
}

async function run() {
  if (!(process.env.GEMINI_API_KEY || process.env.LINT_ANYTHING_API_KEY)) throw Error("Missing Gemini API key")
  const bundle = await reference(base)
  const pairs = []
  for (const {id,prompt,digest,first} of plan) {
    const time = (script:string) => measure(bundle,script,id,prompt)
    const arms = first==="before" ? {before:await time("reference"),after:await time("prompt")}
      : {after:await time("prompt"),before:await time("reference")}
    pairs.push({id,digest,first,...arms})
  }
  save(path(output),{model,base,pairs})
}
if (live) {
  if ((direct || diagnostic) && await Bun.file(path(output)).exists())
    throw Error("Preserve the first timing record. Use a separate file for any subsequent study.")
  await run()
}

type Arm = Awaited<ReturnType<typeof measure>>
type Pair = {id:string; digest:string; first:string; before:Arm; after:Arm}
const record = await read(output)
const pairs:Pair[] = record.pairs
if (record.base!==base || record.model!==model || pairs.length!==plan.length) throw Error("Wrong timing record")
const errors:string[] = [], timeouts:string[] = [], changedBaseline:string[] = [], changedCandidate:string[] = [], lost:string[] = []
for (const [i,{id,digest,first,before,after}] of pairs.entries()) {
  const c = plan[i]!
  if (c.id!==id || c.digest!==digest || c.first!==first) throw Error("Changed pair "+id)
  for (const [name,arm] of Object.entries({before,after})) {
    const key = id+"/"+name
    if (!arm || !Number.isFinite(arm.ms) || arm.ms<=0 || typeof arm.invited!=="boolean" ||
      typeof arm.timeout!=="boolean" || !Array.isArray(arm.errors) ||
      [arm.requests,arm.tokens,arm.questions].some(n=>!Number.isInteger(n) || !n || n<=0))
      errors.push(key+" missing measurement")
    if (arm?.timeout) timeouts.push(key)
    for (const error of arm?.errors??[]) errors.push(key+" "+error)
  }
  if (before?.invited!==c.expected.before.invited) changedBaseline.push(id)
  if (after?.invited!==c.expected.after.invited) changedCandidate.push(id)
  if ((before?.invited || c.expected.before.invited || c.expected.after.invited) && !after?.invited) lost.push(id)
  console.log(id,first,"first",before?.ms,"→",after?.ms,"ms",before?.invited,"→",after?.invited)
}
console.log({errors,timeouts,changedBaseline,changedCandidate,lost})
if (confirm) {
  // Reproduce the original failure exactly. Never count incomplete timing
  // or partial billing information as a successful study.
  const digest = new Bun.CryptoHasher("sha256").update(await Bun.file(path(output)).text()).digest("hex")
  if (digest!=="4590968f97ccedc1f110376c253c0f9fd3fead983baa1e0750256675425d376d")
    throw Error("Changed incomplete timing record")
  eligibility("Mixed confirmation timing",!errors.length && !timeouts.length && !lost.length)
  process.exit(process.exitCode ?? 0)
}
if (errors.length) throw Error("Incomplete timing comparison")
const sum = (xs:number[]) => xs.reduce((a,b)=>a+b,0)
const rank = (xs:number[],p:number) => xs.toSorted((a,b)=>a-b)[Math.ceil(xs.length*p)-1]!
function median(xs:number[]) {
  const sorted = xs.toSorted((a,b)=>a-b)
  const i = Math.floor(sorted.length/2)
  if (sorted.length%2) return sorted[i]!
  return (sorted[i-1]!+sorted[i]!)/2
}
function summary(arm:"before"|"after") {
  const xs = pairs.map(p=>p[arm])
  const times = xs.map(x=>x.ms)
  return {invited:xs.filter(x=>x.invited).length,total:xs.length,medianMs:median(times),p95Ms:rank(times,.95),
    questions:sum(xs.map(x=>x.questions!)),requests:sum(xs.map(x=>x.requests!)),tokens:sum(xs.map(x=>x.tokens!))}
}
function delta(rows:Pair[]) {
  return {ms:median(rows.map(r=>r.after.ms-r.before.ms)),
    usd:sum(rows.map(r=>r.after.tokens!-r.before.tokens!))/rows.length/10000}
}
const draw = random(23047)
const samples = Array.from({length:10000},()=>delta(pairs.map(()=>pairs[draw(pairs.length)]!)))
const interval = (metric:"ms"|"usd") => [rank(samples.map(s=>s[metric]),.025),rank(samples.map(s=>s[metric]),.975)] as const
const before = summary("before"), after = summary("after")
const medianDelta95Ms = interval("ms"), extraUSDPerThousand95 = interval("usd")
console.log({before,after,extraRequests:after.requests-before.requests,extraTokens:after.tokens-before.tokens,
  medianDeltaMs:delta(pairs).ms,medianDelta95Ms,extraUSDPerThousand:delta(pairs).usd,extraUSDPerThousand95})
// The mixed-population cost gate belongs to the complete comparison.
if (diagnostic) {
  if (changedBaseline.length || changedCandidate.length || timeouts.length ||
      pairs.some(p=>[p.before,p.after].some(arm=>!arm.stages?.length ||
        arm.stages.some(stage=>stage.status!=="ok" || !stage.attempts.length)))) throw Error("Changed timeout diagnosis")
} else eligibility("Mixed invitation latency",!timeouts.length && !changedBaseline.length && !lost.length &&
  after.p95Ms<4000 && medianDelta95Ms[1]<1000)
