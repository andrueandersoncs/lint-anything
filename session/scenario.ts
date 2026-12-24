// Opt-in session experiment. Keep only fields from this harness delivery.
// In particular a reply can carry its own question or selected passage.
import { planSessionRequests, type Model } from "../src/decision-model.ts"
import { normalize } from "./hosts.ts"
import { codexAnnotations, questionReplies, screened } from "./privacy.ts"
import type { Host } from "./types.ts"

export function scenarioQuestions(scenarios: readonly string[]) {
  return scenarios.map(scenario => ({
    instructions: `Does the input imply the following scenario: ${scenario}?`
  }))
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

export function scenarioInput(raw: Record<string,unknown>, host: Host) {
  const hook = normalize(raw,host,true)
  const event = hook?.event
  if (!event || event.kind!=="prompt") throw Error("Missing current prompt")
  const human = event.incomplete ? undefined : event.text
  const prompt = hook.annotated && typeof raw.prompt==="string" ? codexContent(raw.prompt,human) : human
  if (!prompt) throw Error("Missing current prompt content")
  if (host==="antigravity") return JSON.stringify({hookEventName:raw.hookEventName,lastUserInput:prompt})
  return JSON.stringify({hook_event_name:raw.hook_event_name,prompt})
}

export function planScenarios(raw: Record<string,unknown>, host: Host, scenarios: readonly string[],
  model: Pick<Model, "format" | "model">) {
  return planSessionRequests(scenarioInput(raw,host), scenarioQuestions(scenarios), model)
}
