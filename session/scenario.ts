// Experimental session request format. Accept one event, never a transcript.
// Hosts already separate the human text from selected assistant passages.
import { planSessionRequests, type Model } from "../src/decision-model.ts"
import type { Event } from "./types.ts"

export function planScenarios(event: Event, scenarios: readonly string[], model: Pick<Model, "format" | "model">) {
  if (event.incomplete || !event.text) throw Error("Missing current event content")
  const questions = scenarios.map(scenario => ({
    instructions: `Does the input imply the following scenario: ${scenario}?`
  }))
  return planSessionRequests(event.text, questions, model)
}
