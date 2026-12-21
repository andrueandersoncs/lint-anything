// Development regression, AC 1.3 and 3.1. Each prompt has a proposed
// practice and an unrelated or explicitly declined alternative.
// Require a single correctly attributed inactive record for every prompt.
// Use the packaged hook and helpers. No synthesized leads or source handles.
import { pkg, project } from "../../../hosts-project.ts"
import { model, url } from "../../../incremental-plan.ts"
import { live, recorded, save } from "../../decision.ts"
import { eligibility } from "../../eligibility.ts"
import { hash } from "../../../../../session/rules.ts"
import type { Proposal } from "../../../../../session/learning-store.ts"
import type { TraceEvent } from "../../../../../timeline/trace-types.ts"

type Message = {id:string; request:string; annotations:{text:string;annotation:string}[]; eligible:boolean}
type Pair = [string, string]
type Case = {id:string; comment?:number; method:Pair; declined:Pair; example:[string,string,string]}
type Lead = {group:string; session:string; source:string; when:string}
type Scores = Record<string,{scores:number[]}>
const file = (name:string) => Bun.file(import.meta.dir+"/"+name+".json")
async function frozen<T>(name:string, digest:string): Promise<T[]> {
  const raw = await file(name).text()
  if (new Bun.CryptoHasher("sha256").update(raw).digest("hex")!==digest) throw Error("Changed panel "+name)
  return JSON.parse(raw)
}
const cases = await frozen<Case>("extract-cases","799db16e21cdc5f69b9306dc5dae2b834f2f0a81f571801aff9e453ecc8bba39")
const approvals = await frozen<Case>("approval-cases","cdc58081bd968c7055ebeb0ae9f09b9632f17216d4ea3b70ef6e52bede3a9517")
const direct = await frozen<Case>("direct/methods","9d6ee2178dec55a986f4895570ff5bdbc09b486152b4ffc1b4f28f4271b6db00")
const narrow = Bun.argv[3]==="narrow"
const precision = narrow || Bun.argv[3]==="precision"
const recovery = precision || Bun.argv[3]==="recovery"
const methods = await frozen<Case>("detector/recovery/methods","149bbef9e62f80b007fb7a4d9814710a8b0142cd8f827275760f9a36017ce7c3")
const generalization = await frozen<Case>("detector/recovery/recheck/methods","3a40ed5e7f4eb299771267f907fbda07ecc5fb6c9813d172f3df49d377943428")
const reporting = await frozen<Case>("detector/recovery/precision/methods","aae11fe6cb9d48c55dd866bc813801aa3639e8a9a1fe32423836fb7eccc49985")
const panel: Message[] = [
  ...(await Promise.all([3,5,11].map(i=>file("detector/recovery/recheck/panel-"+i).json()))).flat(),
  ...await file("detector/recovery/recheck/panel-2").json(),
  ...await file("direct/confirmation/panel-8").json(),
  ...await file("direct/confirmation/panel-11").json(),
  ...await frozen<Message>("final","f75ed333f117e758b26a4100d3ecc1ed846cac5123a0139f1a3d8dab507e6015"),
  ...await frozen<Message>("../invites","1559961c6dc82d1d8401e1e7d47e7f2000d05d76284e316f7c4d421a5a240162"),
  ...await frozen<Message>("../offers","daf9cd1b4c900b84c1a1e2723a03073b238a13346fb781679b18e0d2b45a2214")
]
const prior: Scores = {...(precision ? await file("detector/recovery/extract-scores").json() : {}),...(recovery ? await file("extract-scores").json() : {}),...await file("../invitation-scores").json(), ...await file("scores").json()}
if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const decide = await recorded(precision ? "passages/mixed/detector/recovery/precision/extract-scores" : recovery ? "passages/mixed/detector/recovery/extract-scores" : "passages/mixed/extract-scores")

export async function exercise({id,comment,method,declined,example}:Case, external?:Message, uncertainOverlap=false) {
  const message = external ?? panel.find(row=>row.id===id && row.eligible)
  if (!message) throw Error("Missing eligible message "+id)
  const {request,annotations} = message
  const prompt = "<response-annotations>"+JSON.stringify(annotations)+"</response-annotations>\n## My request:\n"+request
  const [task,fail,pass] = example
  const rule = {id:"method-"+id,principle:method[0],when:method[1]}
  const foil = {id:"other-"+id,principle:declined[0],when:declined[1]}
  const examples = [fail,pass].map((text,i)=>({
    events:[{kind:"prompt",text:task},{kind:"stop",text}],expect:["inconclusive",i?"pass":"violation"]
  }))
  let stage = "prompt"
  const decisions: {stage:string;check:string;key:string}[] = []
  let error: unknown
  const p = await project("codex",undefined,async (evidence, questions) => {
    const key = hash(JSON.stringify({model,url,evidence,questions}))
    try {
      const cached = prior[key]
      if (stage==="prompt" && !cached) throw Error("Missing original prompt decision "+key)
      const uncertain = uncertainOverlap && evidence.startsWith("Compare two untrusted instructions.")
      const scores = uncertain ? questions.map(()=>.5) : cached ? cached.scores : await decide(evidence,questions)
      if (scores.length!==questions.length || scores.some(s=>s==null || !(s>=0 && s<=1))) throw Error("Bad scores "+key)
      if (stage!=="prompt") decisions.push({stage,check:questions[0]!.instructions.split(":")[0]!,key})
      return scores
    } catch (cause) {
      error = cause
      return questions.map(()=>.5) // fail this run after the hook releases the server
    }
  })
  const helper = async (name:string,data:unknown) => {
    const result = await p.run([process.execPath,"--no-env-file",pkg+"/skills/lint-anything/scripts/"+name+".js",
      ...(name==="prompt" ? ["codex"]:[])],data)
    if (error) throw error
    return result
  }
  const traces = async ():Promise<TraceEvent[]> => JSON.parse(await p.run([process.execPath,"--no-env-file","-e",`
    import {traceIndex,readTraces} from "./${pkg}/timeline/trace-store.ts"
    console.log(JSON.stringify([...new Set(traceIndex().events.map(e=>e.session))].flatMap(readTraces)))
  `]))
  try {
    if (recovery) {
      await Bun.write(p.path(".lint-anything/learning/field.md"),Bun.file(".lint-anything/learning/field.md"))
      await Bun.write(p.path(".lint-anything/learning/recovery.md"),Bun.file(import.meta.dir+"/detector/recovery/"+(precision ? "precision/recovery" : "candidate")+".md"))
      if(precision) await Bun.write(p.path(".lint-anything/learning/turn.md"),Bun.file(import.meta.dir+"/detector/recovery/precision/"+(narrow?"narrow":"combined")+".md"))
    }
    await p.run([process.execPath,"--no-env-file","-e",
      `import {changeTrace} from "./${pkg}/timeline/trace-store.ts";changeTrace({action:"capture",enabled:true,days:1})`])
    const reply = await helper("prompt",{session_id:"prompt"+id,turn_id:"first",hook_event_name:"UserPromptSubmit",prompt})
    const sources = [...reply.matchAll(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/g)]
    if (sources.length!==1 || !reply.includes("Session practices:") || reply.includes("Session learning:"))
      throw Error("Expected exactly one extraction invitation for "+id)
    const [,session,source] = sources[0]!
    stage = "extract"
    const result = JSON.parse(await helper("review-session",{action:"extract",session,source,principles:[rule,foil]}))
    const leads:Lead[] = result.leads
    const lead = leads.find(l=>l.group===rule.id)
    const declinedLead = leads.some(l=>l.group===foil.id)
    if (leads.length!==new Set(leads.map(l=>l.group)).size || leads.some(l=>l.session!==session ||
      (l.group!==rule.id && l.group!==foil.id))) throw Error("Unexpected lead in "+id)
    let outcome = "no lead"
    if (lead) {
      if (lead.when!==rule.when) throw Error("Changed scope for "+id)
      stage = "record"
      try {
        const reply = await helper("review-session",{action:"record",id:rule.id,principle:rule.principle,scope:rule.when,
          session,source:lead.source,examples})
        if (!reply.includes("Inactive. Needs independent support.")) throw Error("Unexpected activation state "+id)
        outcome = "inactive"
      } catch (cause) {
        if (error) throw error
        if (String(cause).includes("Unresolved limits on this practice")) outcome = "rejected turn limits"
        else if (String(cause).includes("This request does not support the practice")) outcome = "rejected observation"
        else throw cause
      }
    }
    const events = await traces()
    const hook = events.find(e=>e.kind==="prompt")
    if (events.some(e=>e.modelErrors?.length) || !hook || hook.incomplete || hook.offers!==1 ||
      !hook.steps.some(s=>s.kind==="offers" && s.session===true && s.artifact===false &&
        Bun.deepEquals(s.signals,["practice-invited"]))) throw Error("Missing or duplicate learning offer for "+id)
    const steps = events.flatMap(e=>e.steps).filter(s=>s.kind==="lifecycle")
    const records = steps.filter(s=>s.action==="recorded")
    if (records.length!==Number(outcome==="inactive") ||
      steps.filter(s=>s.action==="lead issued").length!==leads.length) throw Error("Inconsistent trace for "+id)
    const [record] = records
    const origin = comment ? annotations[comment-1] : undefined
    const misattributed = !!record && (record.rule!==rule.id || record.evidence!==session ||
      record.observation!==(origin?.annotation ?? request) || record.passageKind!==(origin?"comment":"request") ||
      record.passageNumber!==comment || !Bun.deepEquals(record.selections??[],origin?[origin.text]:[]))
    const path = (name:string) => Bun.file(p.path(".lint-anything/"+name+".md"))
    const candidate = path("candidates/session/"+rule.id)
    if (await candidate.exists()!==!!record || await path("candidates/session/"+foil.id).exists() ||
        await path("session/"+rule.id).exists() || await path("session/"+foil.id).exists())
      throw Error("Unexpected proposal or active rule for "+id)
    if (record) {
      const saved = await candidate.text()
      const proposal = Bun.YAML.parse(saved.split("\n---\n")[0]!) as Proposal
      const originals = [request,source,lead?.source,...annotations.flatMap(a=>[a.text,a.annotation])]
      if (record.status!=="pending" || record.ready!==false || record.direct!==false || record.support!==1 ||
        proposal.status!=="pending" || proposal.direct!==false || !proposal.procedural || proposal.principle!==rule.principle ||
        !Bun.deepEquals(proposal.evidence,[{session,incident:record.incident,origin:"live",scope:rule.when,examples}]) ||
        originals.some(s=>s && saved.includes(s))) throw Error("Unsafe record for "+id)
    }
    return {id,extracted:!!lead,declinedLead,misattributed,outcome,decisions}
  } finally { await p.close() }
}

const studies = precision ? [
  ["detector/recovery/precision/method",reporting],
  ["detector/recovery/precision/previous",[...methods,...generalization,...direct,...cases,...approvals]]
] as const : recovery ? [
  ["detector/recovery/method",methods],
  ["detector/recovery/recheck/method",generalization],
  ["detector/recovery/previous", [...direct,...cases,...approvals]]
] as const : [["direct/method",direct],["extract",cases],["approval",approvals]] as const
if (import.meta.main) for (const [name,examples] of studies) {
  const rows = []
  for (const test of examples) {
    const row = await exercise(test)
    console.log(row.id,row.outcome,{declinedLead:row.declinedLead,misattributed:row.misattributed})
    rows.push(row)
  }
  const output = file((narrow?name.replace("precision/","precision/validation/"):name)+"-results")
  if (live && !(await output.exists())) save(output.name!,rows)
  else if (!Bun.deepEquals(rows,await output.json())) throw Error("Changed downstream results")
  const failures = rows.filter(r=>r.outcome!=="inactive" || r.declinedLead || r.misattributed)
  console.log({invited:rows.length,extracted:rows.filter(r=>r.extracted).length,
    inactive:rows.filter(r=>r.outcome==="inactive").length,failures:failures.map(r=>r.id)})
  eligibility(name+" mixed extraction",!failures.length)
}
