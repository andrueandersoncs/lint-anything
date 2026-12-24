// Opt-in Gemini request format. The hook is a transport envelope. A copy
// of a prior question or selected passage is not a new speaker event.
import { planSessionRequests, type Model } from "../src/decision-model.ts"
import { normalize } from "./hosts.ts"
import { questionReplies, screened, usableContext } from "./privacy.ts"
import type { Host } from "./types.ts"

export function scenarioQuestions(scenarios: readonly string[]) {
  return scenarios.map(scenario => ({
    instructions: `Does the input imply the following scenario: ${scenario}?`
  }))
}

export function scenarioInput(raw: Record<string,unknown>, host: Host) {
  const hook = normalize(raw,host,true)
  const event = hook?.event
  if (event?.kind==="stop" && event.text && usableContext(event))
    return JSON.stringify({hook_event_name:raw.hook_event_name,last_assistant_message:event.text})
  if (event?.kind!=="prompt") throw Error("Missing current speaker event")
  // The learning decoder may filter short confirmations. Keep the actual
  // human fields for matching, including negative answers and restrictions.
  const pairs = hook?.annotated && typeof raw.prompt==="string" ? questionReplies(raw.prompt) : undefined
  if (pairs && !pairs.every(p=>screened(p.answer))) throw Error("Incomplete answer")
  const prompt = pairs ? pairs.map(p=>p.answer.trim()).join("\n") : !event.incomplete && event.text
  if (!prompt || !screened(prompt)) throw Error("Missing current prompt content")
  if (host==="antigravity") return JSON.stringify({hookEventName:raw.hookEventName,lastUserInput:prompt})
  return JSON.stringify({hook_event_name:raw.hook_event_name,prompt})
}

export function planScenarios(raw: Record<string,unknown>, host: Host, scenarios: readonly string[],
  model: Pick<Model, "format" | "model">) {
  return planSessionRequests(scenarioInput(raw,host), scenarioQuestions(scenarios), model)
}
