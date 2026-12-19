// Run inside the Codex session under investigation. Never read exports or
// dump prompt text, private handoff handles, session IDs or trace bodies.
import { hash } from "../../../session/rules.ts"
import { readTraces } from "../../../timeline/trace-store.ts"

const thread = process.env.CODEX_THREAD_ID
if (!thread) throw Error("Run inside a Codex thread")
const events = readTraces(hash("codex:" + thread))
const prompts = events.filter((e) => e.kind === "prompt")
const offers = prompts.filter((e) =>
  e.steps.some((s) => s.kind === "offers" && Array.isArray(s.signals) && s.signals.includes("practice-invited"))
)
console.log({
  events: events.length,
  prompts: prompts.length,
  annotated: prompts.filter((e) => e.event?.annotations?.length).length,
  incomplete: prompts.filter((e) => e.incomplete).length,
  failed: prompts.filter((e) => e.modelErrors?.length).length,
  practiceInvitations: offers.length,
  stops: events.filter((e) => e.kind === "stop").length,
})
if (!prompts.length) {
  console.error("No retained prompt hook for this thread. Automatic learning is unverified.")
  process.exitCode = 1
}
