import { checkFeedbackScope } from "../../../../learning/maintenance.ts"
import { feedbackEvidence } from "../../../../session/learning.ts"
import { verifyTurnLimits as firstLimits } from "./initial/limits.ts"
// AC 3.1. Paired comparisons after a coding agent proposes a practice.
// Decisions are keyed by the model, endpoint, exact evidence and questions.
import { assessPrinciples, supportingPassage, taskScope } from "../../../../session/discovery.ts"
import { verifyObservation, verifyTurnLimits } from "../../../../session/live-practices.ts"
import type { Lead } from "../../../../session/learning.ts"
import type { Ask } from "../../../../session/model.ts"
import { codexPrompt } from "../../../../session/privacy.ts"
import { live, recorded, save } from "../decision.ts"
import { eligibility } from "../eligibility.ts"

type Case = {
  id:string; request:string; annotations:{ text:string; annotation?:string }[]
  principle:string; when:string; source:string|null
}
const path = (name:string) => import.meta.dir + "/" + name + ".json"
const samples:Case[] = []
const practices = await Bun.file(path("practices")).json()
for (const panel of ["scopes","confirm","waivers"]) {
  for (const row of await Bun.file(path("../annotations/"+panel)).json()) {
    const {id,request,comment,selection,relevant,unrelated} = row
    const item = practices.shift()
    if (item.id!==id) throw Error("Mismatched practice "+id)
    const data = {request,annotations:[{text:selection,annotation:comment}],principle:item.principle}
    samples.push({...data,id,when:relevant,source:item.source},{...data,id:id+"-other",when:unrelated,source:null})
  }
}
if (samples.length!==72 || practices.length) throw Error("Development data changed")
if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const ask = await recorded("passages/scores")

async function observation(lead: Lead, first = false) {
  try {
    await (first ? firstLimits : verifyTurnLimits)(lead,lead.principle!,lead.when!,ask)
    await verifyObservation(first ? {...lead,passages:undefined}:lead,ask)
    return "record"
  } catch (e) {
    if (!(e instanceof Error)) throw e
    if (e.message === "Unresolved limits on this practice") return "limits"
    if (e.message === "This request does not support the practice in that situation") return "observation"
    throw e
  }
}

async function trial({id,request,annotations,principle,when,source}: Case, development:boolean) {
  const prompt = codexPrompt("<response-annotations>"+JSON.stringify(annotations)+"</response-annotations>\n## My request:\n"+request)
  if (!prompt) throw Error("Invalid prompt "+id)
  const {text,annotations:quotes} = prompt
  const item = {id,principle,when}
  const lead:Lead = {...prompt,...item,origin:"live",action:"candidate",prior:[],session:id,incident:id}
  const relation = (await assessPrinciples([{kind:"prompt",text,annotations:quotes}], [item], ask)).get(id)
  const before = relation==="support" && ((await taskScope(text,when,ask,quotes))??0)>=.8
  const bind = async (variant:"field"|"assigned"|"both") => {
    if (relation!=="support") return
    // Replay the two rejected scope variants only on development.
    const review:Ask = (state,qs) => {
      const q = qs[0]!.instructions
      if (variant==="field" && q.startsWith("Task scope: Does the human ask") ||
          variant==="assigned" && q.startsWith("Task scope: Does the latest")) return Promise.resolve([1])
      return ask(state,qs)
    }
    return supportingPassage(prompt,item,variant==="both"?ask:review)
  }
  const field = await bind("both")
  const after = !field ? null : field.kind==="comment" ? "comment:"+field.number : "request"
  const previous = before ? await observation(lead) : "held"
  const current = field ? await observation({...lead,passage:field}) : "held"
  const initial = field ? await observation({...lead,passage:field},true) : "held"
  let repeated = false
  if (field && current!=="limits") {
    try {
      await checkFeedbackScope(principle,[feedbackEvidence({...field,prior:[]})],principle+" "+when,ask)
      repeated = true
    } catch (e) {
      if (!(e instanceof Error) || e.message!=="Repeated feedback does not support the draft and its scope") throw e
    }
  }
  const variants = development ? {fieldOnly:!!await bind("field"),assignmentOnly:!!await bind("assigned")} : {}
  return {id,source,relation,before,after,previous,current,initial,repeated,...variants}
}

async function panel(name:string, data:Case[]) {
  const rows:Awaited<ReturnType<typeof trial>>[] = []
  let cursor=0
  await Promise.all(Array.from({length:4},async () => {
    while(cursor<data.length) {
      const i = cursor++
      rows[i] = await trial(data[i]!,name==="development")
    }
  }))
  for (const stage of ["binding","record"] as const) {
    const pairs = rows.map(r=>({id:r.id,source:r.source, before:stage==="binding"?r.before:r.previous==="record",
      after:stage==="binding"||r.current==="record"?r.after:null}))
    const errors = pairs.filter(r=>r.source!==r.after)
    const losses = errors.filter(r=>r.before===!!r.source)
    const gains = pairs.filter(r=>r.source===r.after && r.before!==!!r.source)
    const falsePositives = errors.filter(r=>r.after)
    console.log(name,stage,{before:pairs.filter(r=>r.before===!!r.source).length,after:rows.length-errors.length,
      total:rows.length, errors:errors.map(r=>r.id), gains:gains.map(r=>r.id), losses:losses.map(r=>r.id),
      falsePositives:falsePositives.map(r=>r.id)})
    eligibility(name+" "+stage,!losses.length && !falsePositives.length && (name!=="development" || gains.length>0))
  }
  const lost = rows.filter(r=>r.repeated && r.source && r.current!=="record").map(r=>r.id)
  console.log(name, "previous repeated-correction question set on bound leads", rows.filter(r=>r.repeated).length, "lost", lost)
  eligibility(name+" historical recording", !lost.length)
  const target = path(name)
  if (live && !(await Bun.file(target).exists())) save(target,rows)
  else if (!Bun.deepEquals(rows,await Bun.file(target).json())) throw Error("Recorded decisions changed for "+name)
}
async function frozen(name:string, digest:string) {
  const data = await Bun.file(path(name)).text()
  if (new Bun.CryptoHasher("sha256").update(data).digest("hex")!==digest) throw Error("Changed blind cases")
  return JSON.parse(data) as Case[]
}
await panel("development",samples)
await panel("independent",await frozen("sealed","7d26dd5ef5d917a927270da2fde7caf142184bd26fd245cebd5f8d87e143961f"))
await panel("verification",await frozen("record","e8d2f89dd45fb71d3e4aab86c546c8a4db312b7e6ab80cb8cb44584f86c95081"))
await panel("confirmation",await frozen("adjudicate","52f5b88b2963f4017f777afd3941f4c17a6dc9a5e04ce43e21c0cbd5cb5dd771"))
