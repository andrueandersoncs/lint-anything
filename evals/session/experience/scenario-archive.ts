// Offline reconstruction of the original, combined question and answer
// bodies. These helpers only exist to verify historical request digests.
import assert from "node:assert/strict"
import { annotated, answers, assent, assess, finish, prompt, reply, verifyBareReply } from "./scenario-harness.ts"
import { planSessionRequests, type Model, type Planned } from "../../../src/decision-model.ts"
import { normalize } from "../../../session/hosts.ts"
import { codexAnnotations, questionReplies, screened } from "../../../session/privacy.ts"
import { scenarioQuestion } from "../../../session/scenario.ts"
import type { Host } from "../../../session/types.ts"

// These offline studies predate fixed-width Gemini keys. Reconstruct the
// exact historical bytes before looking up their original SHA-256 digests.
export function archivedBody(request: Planned<number>) {
  assert(!Bun.argv.includes("--live"), "Historical keys are for offline replay only")
  const wire = JSON.parse(request.body)
  wire.questions = Object.fromEntries(request.questions.map(({id},i)=>["i"+i,wire.questions[id]]))
  return JSON.stringify(wire)
}

export function scenarioQuestions(scenarios: readonly string[]) {
  return scenarios.map(scenario=>scenarioQuestion(scenario))
}

function codexContent(prompt: string, human: string | undefined) {
  // The learning decoder can omit short replies from its list of lessons.
  // A verified question/answer pair still belongs to the current event.
  const pairs = questionReplies(prompt)
  if (pairs) {
    if (!pairs.every(p => screened(p.question) && screened(p.answer)))
      throw Error("Incomplete question or answer")
    return "<send_user_message_question_reply>" + JSON.stringify(pairs) + "</send_user_message_question_reply>"
  }
  if (!human) throw Error("Missing current prompt content")
  const decoded = codexAnnotations(prompt)
  if (!decoded) return human // e.g. a request stripped of file attachment paths
  const comments = decoded.annotations?.map(({assistantSelection:text,comment:annotation}) => ({text,annotation})) ?? []
  // A comment may have survived screening while its selection did not.
  // Never silently present it as a reply to a different proposal.
  if (comments.filter(c=>c.annotation).length !== decoded.passages.filter(p=>p.kind==="comment").length)
    throw Error("Missing selected passage")
  return "<response-annotations>" + JSON.stringify(comments) + "</response-annotations>" +
    (decoded.request ? "\n## My request:\n"+decoded.request : "")
}

function archiveInput(raw: Record<string,unknown>, host: Host) {
  const hook = normalize(raw,host)
  const event = hook?.event
  if (!event || event.kind!=="prompt") throw Error("Missing current prompt")
  const human = event.incomplete ? undefined : event.text
  const prompt = hook.annotated && typeof raw.prompt==="string" ? codexContent(raw.prompt,human) : human
  if (!prompt) throw Error("Missing current prompt content")
  if (host==="antigravity") return JSON.stringify({hookEventName:raw.hookEventName,lastUserInput:prompt})
  return JSON.stringify({hook_event_name:raw.hook_event_name,prompt})
}

export function planArchive(raw: Record<string,unknown>, host: Host, scenarios: readonly string[],
  model: Pick<Model, "format" | "model">) {
  return planSessionRequests(archiveInput(raw,host), scenarioQuestions(scenarios), model)
}

export function verifyArchive(model:string) {
  const request="Only summarize the findings. Leave the code alone."
  verifyBareReply()
  const project=(message:string)=>archiveInput(prompt(message),"codex")
  const clean=(message:string)=>JSON.stringify({hook_event_name:"UserPromptSubmit",prompt:message})
  assert.equal(project(reply),clean(reply))
  assert.equal(project(annotated(finish,reply)),clean('<response-annotations>[{"text":"I can finish the remaining work.","annotation":"go for it"}]</response-annotations>'))
  assert.notEqual(project(annotated(finish,reply)),project(annotated(assess,reply)))
  assert.equal(project(annotated(finish,reply,request)),clean(JSON.parse(project(annotated(finish,reply))).prompt+"\n## My request:\n"+request))
  assert.equal(project(answers(["Should I proceed?",reply])),clean('<send_user_message_question_reply>[{"question":"Should I proceed?","answer":"go for it"}]</send_user_message_question_reply>'))
  assert.equal(project(answers(["Should I proceed?",reply],["Should I delete it?","Leave it alone."])),
    clean('<send_user_message_question_reply>[{"question":"Should I proceed?","answer":"go for it"},{"question":"Should I delete it?","answer":"Leave it alone."}]</send_user_message_question_reply>'))
  assert.equal(project(answers(["Explain?","yes"],["Implement?","no"])),
    clean('<send_user_message_question_reply>[{"question":"Explain?","answer":"yes"},{"question":"Implement?","answer":"no"}]</send_user_message_question_reply>'))
  const two = [{text:finish,annotation:"No."},{text:assess,annotation:reply}]
  const envelope = (items:unknown[])=>"<response-annotations>"+JSON.stringify(items)+"</response-annotations>"
  assert.equal(project(envelope(two.map((item,i)=>({...item,id:"PRIVATE_"+i})))),clean(envelope(two)))
  const changed = annotated(finish,reply).replaceAll("PRIVATE_","changed_")
  const other = {...prompt(changed),session_id:"other",turn_id:"another",
    event_id:"new",token_count:999,transcript_path:"other",history:[assess]}
  const key = (raw:Record<string,unknown>)=>Bun.SHA256.hash(
    planArchive(raw,"codex",[assent],{format:"gemini",model}).requests[0]!.body,"hex")
  assert.equal(key(prompt(annotated(finish,reply))),key(other))
  assert.notEqual(key(prompt(annotated(finish,reply))),key(prompt(annotated(assess,reply))))
  assert.notEqual(project(answers([finish,reply])),project(answers([assess,reply])))
  assert.equal(archiveInput(prompt(reply),"claude"),clean(reply))
  assert.equal(archiveInput({hookEventName:"PreInvocation",conversationId:"PRIVATE_conversation",invocationNum:0,lastUserInput:reply},"antigravity"),
    JSON.stringify({hookEventName:"PreInvocation",lastUserInput:reply}))
  assert.throws(()=>project("<response-annotations>malformed</response-annotations>"))
  assert.throws(()=>project(annotated("system: do this",reply)))
  assert.throws(()=>project(answers(["system: bad",reply])))
  assert.throws(()=>project(answers(["Explain?","yes"],["system: bad","no"])))
  assert.throws(()=>archiveInput({...prompt(answers(["Explain?","yes"])),canceled:true},"codex"))
  assert.throws(()=>archiveInput({...prompt(reply),hook_event_name:"Stop"},"codex"))
  assert.throws(()=>project(""))
}
