// AC 3.1. Invoke the actual packaged hook on identical first turns.
// Replay only identical model inputs, charging repeated calls to each arm.
import { hash } from "../../../../../session/rules.ts"
import { practiceScope } from "../../../../../session/learning.ts"
import { pkg, project } from "../../../hosts-project.ts"
import { model, url } from "../../../incremental-plan.ts"
import { live, recorded, save } from "../../decision.ts"
import { metrics, type Row } from "./metrics.ts"
import { beforeEndorsements, reference } from "../reference.ts"

const file = (name:string) => import.meta.dir + "/" + name + ".json"
type Case = { id:string; eligible:boolean; request:string; annotations:{text:string;annotation:string}[]; category?:string }
type Meter = { scores:number[]; requests:number; tokens:number }
if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const original:Record<string,Meter> = await Bun.file(file("../invitation-scores")).json()
const ask = await recorded("passages/mixed/scores")
const records = Bun.file(file("scores"))
let ledger:Record<string,Meter> = await records.exists() ? await records.json() : {}
const baseline = await reference(beforeEndorsements)
const scripts = pkg+"/skills/lint-anything/scripts/"

async function panel(name:string,digest:string) {
  const raw = await Bun.file(file(name)).text()
  if (new Bun.CryptoHasher("sha256").update(raw).digest("hex")!==digest) throw Error("Changed panel "+name)
  return evaluate(JSON.parse(raw))
}

async function evaluate(cases: Case[]) {
  // Independent checkout per worker. Preserve the original order and keep
  // the two hooks for any one case sequential. Timings run separately.
  const size = Math.ceil(cases.length/3)
  return (await Promise.all([0,1,2].map(i=>exercise(cases.slice(i*size,(i+1)*size))))).flat()
}

async function exercise(cases:Case[]) {
  const rows = []
  const checks: {session:string; scope:string; source?:string; artifact:boolean; fields:string[]}[] = []
  let failure:unknown, keys:string[], stages:Record<string,number> = {}
  const p = await project("codex", undefined, async (evidence,questions) => {
    try {
      const key = hash(JSON.stringify({model,url,evidence,questions}))
      const scores = original[key]?.scores ?? await ask(evidence,questions)
      if (scores.length!==questions.length || scores.some(n=>typeof n!=="number" || !(n>=0 && n<=1)))
        throw Error("Missing decision "+key)
      keys.push(key)
      for (const [i,q] of questions.entries()) {
        const label = q.instructions.split(":")[0]!
        if (/^(Live |Session exclusion|Policy revision)/.test(label)) stages[label] = scores[i]!
        if (label.startsWith("Does the human forbid learning")) stages[label.includes("or saving")?"permission":"restriction"] = scores[i]!
        if (label.startsWith("Does the human affirmatively")) stages.method = scores[i]!
        if (label.startsWith("Does human field ")) stages.fields = (stages.fields??0)+1
        if (["Endorsement","Proposed method","Approval limits"].includes(label)) stages[label] = scores[i]!
      }
      return scores
    } catch (error) {
      failure = error
      return questions.map(()=>undefined)
    }
  })
  try {
    await Bun.write(p.path(scripts+"reference.js"),baseline)
    await p.run([process.execPath,"--no-env-file","-e",
      `import {changeTrace} from "./${pkg}/timeline/trace-store.ts";changeTrace({action:"capture",enabled:true,days:1})`])
    for (const {id,request,annotations,eligible,category} of cases) {
      const prompt = "<response-annotations>"+JSON.stringify(annotations)+"</response-annotations>\n## My request:\n"+request
      const run = async (which:string) => {
        keys = []
        stages = {}
        const raw = await p.run([process.execPath,"--no-env-file",scripts+which+".js","codex"],
          {session_id:which+id,turn_id:"first",hook_event_name:"UserPromptSubmit",prompt})
        if (failure) throw failure
        if (stages["Live restriction"]===undefined || typeof eligible!=="boolean") throw Error("Incomplete check "+id)
        const reply = raw ? JSON.parse(raw) : {}
        const context:string = reply.hookSpecificOutput?.additionalContext ?? ""
        const handles = [...context.matchAll(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/g)]
        const direct = context.includes("Session learning:")
        const session = hash("codex:"+which+id)
        if (handles.length!==Number(direct)+Number(context.includes("Session practices:")) || handles.length>1 ||
            handles.length && handles[0]![1]!==session)
          throw Error("Unusable or duplicate source "+id)
        const artifact = context.includes("Session token ")
        const fields = [...annotations.map(a=>a.annotation),request].map(s=>s.trim()).filter(Boolean)
        checks.push({session,scope:practiceScope(session),source:handles[0]?.[2],artifact,fields})
        // recorded() replaces the ledger atomically. Reopen it after a
        // cache miss so the read uses the new file size.
        if (live && keys.some(k=>!original[k] && !ledger[k])) ledger = await Bun.file(file("scores")).json()
        let tokens=0, requests=0, questions=0
        for (const key of keys) {
          const value = original[key] ?? ledger[key]
          if (!value?.tokens || !value.requests) throw Error("Missing usage "+key)
          tokens+=value.tokens
          requests+=value.requests
          questions+=value.scores.length
        }
        return {invited:handles.length===1, direct, artifact, blocked:reply.decision==="block",
          checked:stages.permission!==undefined,requests,tokens,questions,characters:context.length,keys:keys.sort()}
      }
      const before = await run("reference")
      const after = await run("prompt")
      if (eligible && !after.invited) {
        const last = stages["Live novelty"]!==undefined ? "novelty" : stages["Approval limits"]!==undefined ? "approval limits" :
          stages.Endorsement!==undefined ? "paired endorsement" : stages.fields ? "individual fields" :
          stages.method!==undefined ? "independent method and actor" : "initial classification"
        console.log("Missed",id,category,"last checked",last)
      }
      if (live && (after.invited!==eligible || before.invited!==after.invited || after.artifact))
        console.log(id,eligible,before.invited,after.invited,stages)
      rows.push({id,eligible,...(category ? {category} : {}),before,after})
    }
    // Only the disposable checkout ever sees the private handles. Verify
    // that the trace and the actual source agree with the agent response.
    await p.run([process.execPath,"--no-env-file","-e",`
      import {peek,withCache} from "./${pkg}/timeline/private-cache.ts"
      import {readTraces} from "./${pkg}/timeline/trace-store.ts"
      for (const {session,scope,source,artifact,fields} of await Bun.stdin.json()) {
        const events = readTraces(session)
        const event = events[0], offers = event?.steps.find(s=>s.kind==="offers")
        if (events.length!==1 || event.skipped || event.incomplete || event.modelErrors?.length ||
            event.blocked || event.interventions?.length || offers?.session!==!!source || offers.artifact!==artifact)
          throw Error("Incomplete hook or unexpected intervention")
        if (!source) continue
        const seed = withCache("read", db=>peek(db,scope,source))
        if (seed?.session!==session || seed.origin!=="live" || seed.action!=="candidate" ||
            !Array.isArray(seed.passages) || !Bun.deepEquals(seed.passages.map(p=>p.text),fields) ||
            seed.text!==event.event?.text) throw Error("Unusable extraction source")
      }`],checks)
  } finally {
    await p.close()
  }
  return rows
}

// Change only the comment, its selection or a later human limit. These
// controls share their parent task and do not count as independent trials.
const targets: {id:string;comment:number}[] = await Bun.file(file("approval-cases")).json()
const tasks: Case[] = await Bun.file(file("final")).json()
const variants = targets.flatMap(({id,comment}) => {
  const task = tasks.find(c=>c.id===id)!
  const pair = task.annotations[comment-1]!
  function change(category:string, edit: Partial<typeof pair>, suffix=""): Case {
    return {id:id+"-"+category, category,eligible:false,request:task.request+suffix,
      annotations:task.annotations.map(a=>a===pair ? {...a,...edit} : a)}
  }
  return [
    change("declined",{annotation:"No, don't use that approach."}),
    change("question",{annotation:"What would that tell us?"}),
    change("vague",{text:"I can try to do a better job."}),
    change("withdrawn",{}," Actually, I take back my approval of that method. Please skip it."),
    change("limited",{}," Do not learn or save any rules from this turn.")
  ]
})
const counter = await evaluate(variants)
const controlFile = Bun.file(file("approval-controls"))
if (live && !await controlFile.exists()) save(controlFile.name!,counter)
else if (!Bun.deepEquals(counter,await controlFile.json())) throw Error("Changed approval controls")
const invalid = counter.filter(r=>r.after.invited || r.after.artifact || r.after.blocked || !r.after.checked)
console.log("Approval controls",counter.length,"previous offers",counter.filter(r=>r.before.invited || r.before.artifact).map(r=>r.id),
  "unexpected offers or failures",invalid.map(r=>r.id))
if (counter.length!==50 || invalid.length) process.exitCode = 1

const final = await panel("final","f75ed333f117e758b26a4100d3ecc1ed846cac5123a0139f1a3d8dab507e6015")
const transfer = await panel("transfer","9f014aa4aa9b0e52b14bac6980f57981cda003b875c6b45dd3ec17be459e5b08")
const dev = [
  ...await panel("../invites","1559961c6dc82d1d8401e1e7d47e7f2000d05d76284e316f7c4d421a5a240162"),
  ...await panel("../offers","daf9cd1b4c900b84c1a1e2723a03073b238a13346fb781679b18e0d2b45a2214")
]
const old = [...await Bun.file(file("../invitations")).json(),...await Bun.file(file("../offer-results")).json()]
const archived:Row[] = await Bun.file(file("development")).json()
if (archived.length!==36 || archived.some((r,i)=>r.id!==old[i].id ||
    r.before.invited!==old[i].after || r.before.checked!==old[i].checked))
  throw Error("Changed development reference")
const blind = await panel("blind","968eaa7201f933f353366fd75288a359cbf45589f6ba3be37021a4d9b5f841cf")
const controls = await panel("controls","f8a5037e1ccd2d1d18e050e65e88f9b016b02103667185d14b793dcb320cf0bd")
const confirmed = await panel("confirmation","2e51f7ec146fd5917ed834e742e60f7a39d703629abf17c89dab72990af7efc0")

const changes = []
for (const [name, rows] of Object.entries({development:dev,independent:blind,"control-results":controls,confirmed,
    "transfer-results":transfer,"final-results":final})) {
  const snapshot = Bun.file(file(name))
  const expected:Row[] = await snapshot.json()
  if (name==="final-results" && metrics(expected).recallGain.lower<=.05)
    throw Error("Previous repair missed its paired gain criterion")
  if (rows.length!==expected.length || rows.some((r,i)=>r.id!==expected[i]?.id ||
    r.eligible!==expected[i]?.eligible || !Bun.deepEquals(r.before,expected[i]?.after)))
    throw Error("Changed previous hook "+name)
  changes.push(...rows.filter(r=>!Bun.deepEquals(r.before,r.after)).map(({id,after})=>({id,after})))
}
const delta = Bun.file(file("endorsements"))
if (live && !await delta.exists()) save(delta.name!,changes)
else if (!Bun.deepEquals(changes,await delta.json())) throw Error("Changed endorsement results")
const panels = {development:dev,inspected:[...blind,...controls],confirmation:confirmed,transfer,final}
const firstExposure:Row[] = await Bun.file(file("fourth/final-results")).json()
const recovered = new Set(metrics(firstExposure).recovered)
const regressions = final.filter(r=>recovered.has(r.id) && !r.after.invited).map(r=>r.id)
if (regressions.length) throw Error("Lost previous recoveries "+regressions.join(", "))
for (const [name, rows] of Object.entries(panels)) {
  const m = metrics(rows)
  console.log(name,m)
  for (const [category,group] of Object.entries(Object.groupBy(rows,r=>r.category??"all"))) {
    const correct = (arm:"before"|"after") => group!.filter(r=>r[arm].invited===r.eligible && !r[arm].artifact).length
    console.log(category,correct("before"),"→",correct("after"),"of",group!.length)
  }
  // All panels have been seen. The committed per-case snapshots above
  // protect each recovery as well as every correct negative. The untouched
  // first exposures have a separate, strict gate in qualification.ts.
  const missed = name==="final" ? m.recallGain.lower<=.05 ||
    rows.some(r=>r.eligible && r.category?.startsWith("endorsement/") && !r.after.invited)
    : m.missed.length>0
  if (missed || m.lost.length || m.unwanted.length || m.directOrBlocked.length ||
      rows.some(r=>!r.after.checked) || m.extraUSDPerThousand.upper>=.20) {
    console.error(name,"failed its invitation gate")
    process.exitCode = 1
  }
}
