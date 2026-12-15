import { Effect } from "effect"
import { DecisionModel } from "../src/decision-model.ts"
import { recent } from "./transcript.ts"
import { detect, type Detection } from "./detect.ts"
import { candidateSummaries, expireCandidates } from "./catalog.ts"
import { overlap, policySummaries } from "./maintenance.ts"

const guidance = {
  "false-positive":
    "Investigate a possible false positive against the exact disputed finding. Keep compliant code unchanged and add it as a pass.",
  miss: "Investigate the missed violation. Repair selector coverage as well as wording and add both revisions.",
  exception: "Review the existing policy for a scope exception. Retain controls for prohibited behavior.",
  approval: "Capture the specifically approved code as a pass and contrast it with a violating variation.",
  draft: "Draft a rule for a durable requirement, or refine the overlapping rule.",
  candidate:
    "Record the correction as an inactive candidate rule with candidates.js and save the exact evidence pair. After support from two sessions, verify the narrowest shared rule now, even without written guidance.",
  conflict:
    "Record the conflicting requirement as an exception on the existing candidate. Do not strengthen or activate the blanket proposal."
}

function instruction({ action, candidate }: Detection, session: string) {
  if (action === "skip") return
  const token = new Bun.CryptoHasher("sha256").update(session).digest("hex").slice(0, 16)
  return [
    "Use the lint-anything skill. Read references/learning.md and use the packaged helpers. Before editing capture the affected working file verbatim, including uncommitted changes and its repository-relative path. Complete the user's request first.",
    guidance[action],
    `Session token ${token}.` + (candidate ? ` Check candidate ${candidate} for overlap.` : ""),
    "Check existing policies and candidates, including consolidation. Only learn confirmed, observable intent. Optimize and verify automatically. Save only verified rules. Skip ambiguous, read-only or one-off requests silently."
  ].join(" ")
}

async function prompt() {
  const event = await Bun.stdin.json()
  const hookEventName = event.hook_event_name
  let additionalContext: string | undefined
  if (hookEventName === "UserPromptSubmit") {
    if (typeof event.prompt !== "string" || !event.prompt.trim()) return
    if (typeof event.session_id !== "string" || !event.session_id.trim()) return
    const context = {
      prompt: event.prompt,
      recent: await recent(event.transcript_path).catch(() => ""),
      candidates: await candidateSummaries(),
      policies: await policySummaries()
    }
    const result = await Effect.runPromise(
      detect(context).pipe(Effect.provide(DecisionModel.layer()), Effect.timeout("5 seconds"))
    )
    if (!result) return
    additionalContext = instruction(result, event.session_id)
    if (!additionalContext) return
  } else if (hookEventName === "SessionStart") {
    await expireCandidates()
    if (!(await overlap(await policySummaries()))) return
    additionalContext =
      "Use the lint-anything skill for an automatic policy review this session. Check active rules for shared intent. If confirmed, evaluate a consolidated draft with review.js and merge against every original example and a fresh pair. Retire originals only on success. Preserve unrelated work and respect read-only requests."
  } else return
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName, additionalContext } }))
}

// Invalid events and unavailable models must never block a turn.
await prompt().catch(() => {})
