// AC 3.1. Invoke the actual packaged hook on identical first turns.
// Replay only identical model inputs, charging repeated calls to each arm.
import { hash } from "../../../../../session/rules.ts"
import { practiceScope } from "../../../../../session/learning.ts"
import { pkg, project } from "../../../hosts-project.ts"
import { model, url } from "../../../incremental-plan.ts"
import { live, recorded } from "../../decision.ts"
import { reference } from "../reference.ts"

export const file = (name:string) => import.meta.dir + "/" + name + ".json"
export type Case = { id:string; eligible:boolean; request:string; annotations:{text:string;annotation:string}[]; category?:string }
type Meter = { scores:number[]; requests:number; tokens:number }
if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const original:Record<string,Meter> = await Bun.file(file("../invitation-scores")).json()
const ask = await recorded("passages/mixed/scores")
const records = Bun.file(file("scores"))
let ledger:Record<string,Meter> = await records.exists() ? await records.json() : {}
export async function paired(commit:string, candidate?:string, refinement?:string, recovery?:string, update?:{turn:string; recovery:string}, trace=false) {
  const baseline = await reference(commit)
  const frozen = candidate && await reference(candidate)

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
      if (refinement) await Bun.write(p.path(".lint-anything/learning/field.md"),refinement)
      if (update) {
        await Bun.write(p.path(".lint-anything/learning/turn.md"),update.turn)
        await Bun.write(p.path(".lint-anything/learning/recovery.md"),update.recovery)
      } else if (recovery) await Bun.write(p.path(".lint-anything/learning/recovery.md"),recovery)
      if (frozen) await Bun.write(p.path(scripts+"prompt.js"),frozen)
      await p.run([process.execPath,"--no-env-file","-e",
        `import {changeTrace} from "./${pkg}/timeline/trace-store.ts";changeTrace({action:"capture",enabled:true,days:1})`])
      for (const {id,request,annotations,eligible,category} of cases) {
        const prompt = "<response-annotations>"+JSON.stringify(annotations)+"</response-annotations>\n## My request:\n"+request
        const run = async (which:string) => {
          if (update && recovery) await Bun.write(p.path(".lint-anything/learning/recovery.md"),which==="reference" ? recovery : update.recovery)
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
        if (trace) for (const which of ["reference","prompt"]) {
          const session = hash("codex:"+which+id)
          const detail = await p.run([process.execPath,"--no-env-file","-e",`
            import {readTraces} from "./${pkg}/timeline/trace-store.ts"
            console.log(JSON.stringify(readTraces("${session}")[0].steps.filter(s=>s.kind==="detector").map(s=>[s.name,s.nodes.map(n=>[n.id,n.score,n.applicable])])))
          `])
          console.log(id,which,detail)
        }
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
  return {panel,evaluate}
}
