// AC 3.1. Only "live" runs fresh packaged hooks and contacts Gemini.
// Time process launch through exit. Setup and trace inspection are outside the clock.
import { previous, beforeEndorsements, reference } from "../reference.ts"
import { measure } from "./measure.ts"
import { hash } from "../../../../../session/rules.ts"
import { model, random } from "../../../incremental-plan.ts"
import { live, save } from "../../decision.ts"
import { eligibility } from "../../eligibility.ts"

const path = (name:string) => import.meta.dir + "/" + name + ".json"
const read = (name:string) => Bun.file(path(name)).json()
const approvals = Bun.argv[3]==="approvals"
const base = approvals ? beforeEndorsements : previous
const interrupted = Bun.argv[3]==="interrupted"
const probe = Bun.argv[3]==="probe"
const diagnostic = probe || interrupted || Bun.argv[3]==="diagnose"
const confirm = Bun.argv[3]==="confirmation"
const recheck = Bun.argv[3]==="recheck"
const narrow = probe || Bun.argv[3]==="narrow"
const precision = narrow || Bun.argv[3]==="precision"
const turn = precision ? await Bun.file(import.meta.dir+"/detector/recovery/precision/"+(narrow?"narrow":"combined")+".md").text() : undefined
const recovery = precision || interrupted || recheck || Bun.argv[3]==="recovery"
const refinement = recovery ? await Bun.file(".lint-anything/learning/field.md").text() : undefined
const candidate = precision ? await Bun.file(import.meta.dir+"/detector/recovery/precision/recovery.md").text() : recovery ? await Bun.file(import.meta.dir+"/detector/recovery/candidate.md").text() : undefined
const direct = recovery || confirm || Bun.argv[3]==="direct"
const outputs: Record<string,string> = {
  probe:"detector/recovery/precision/validation/interrupted",
  narrow:"detector/recovery/precision/validation/latency",
  precision:"detector/recovery/precision/latency",
  interrupted: "detector/recovery/recheck/interrupted",
  recheck: "detector/recovery/recheck/latency",
  recovery: "detector/recovery/latency",
  diagnose: "direct/confirmation/timeout",
  confirmation: "direct/confirmation/timing",
  direct: "direct/timing",
  approvals: "approval-timing"
}
const output = outputs[Bun.argv[3]??""] ?? "latency"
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
  const ids = probe ? ["spruce","i17"] : interrupted ? ["i11","fennel"] : ["spruce"]
  const affected = ids.map(id=>plan.find(p=>p.id===id)!)
  plan.splice(0,plan.length,...Array.from({length:6},(_,i)=>({
    ...affected[i%affected.length]!,first:Math.floor(i/affected.length)%2?"before":"after"
  })))
}

async function run() {
  if (!(process.env.GEMINI_API_KEY || process.env.LINT_ANYTHING_API_KEY)) throw Error("Missing Gemini API key")
  const bundle = await reference(base)
  const pairs = []
  for (const {id,prompt,digest,first} of plan) {
    const time = (script:string) => measure(bundle,script,id,prompt,diagnostic,refinement,candidate,turn)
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
if (confirm || (recheck || narrow && !probe) && errors.length) {
  // Reproduce the original failure exactly. Never count incomplete timing
  // or partial billing information as a successful study.
  const digest = new Bun.CryptoHasher("sha256").update(await Bun.file(path(output)).text()).digest("hex")
  const expected = narrow ? "33ed63e631b409fdd6461adb2ca96125679f889a69cb564df8340cb98ddc87ae" :
    recheck ? "2c7f6cd522df166b34c8abf9ee92d4a227a68514b700ac20c89f5b63904e61a7" : "4590968f97ccedc1f110376c253c0f9fd3fead983baa1e0750256675425d376d"
  if (digest!==expected)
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
