import { Effect } from "effect"
import { DecisionModel, planSessionRequests, requestPlanner } from "../src/decision-model.ts"
import { recent } from "./transcript.ts"
import { detect, needsFileEvidence, type Detection } from "./detect.ts"
import { candidateSummaries, expireCandidates } from "./catalog.ts"
import { overlap, policySummaries } from "./maintenance.ts"
import { expireFeedback, rememberPrompt } from "../timeline/feedback.ts"
import { runHook } from "../session/runtime.ts"
import { safeText } from "../session/privacy.ts"
import { trace } from "../timeline/trace.ts"
import type { Hook } from "../session/types.ts"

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

function instruction({ action, candidate }: Detection, session: string, prompt: string, path?: string) {
  if (action === "skip") return
  const token = new Bun.CryptoHasher("sha256").update(session).digest("hex").slice(0, 16)
  const source = ["draft", "approval", "candidate"].includes(action)
    ? rememberPrompt(token, session, prompt, path)
    : undefined
  return [
    "Use the lint-anything skill. Read references/learning.md and use the packaged helpers. Before editing capture the affected working file verbatim, including uncommitted changes and its repository-relative path. Complete the user's request first.",
    guidance[action],
    ...(action === "draft" || action === "approval"
      ? ['Include "origin":"automatic" in review.js only for a new rule inferred from feedback without a request to create or remember a rule.']
      : []),
    `Session token ${token}.` + (candidate ? ` Check candidate ${candidate} for overlap.` : ""),
    ...(source ? [`Source token ${source}. For new lessons include "session" and "source" in candidates.js or direct review.js. For promotion include "session" in review.js. Never copy the prompt.`] : []),
    "Check existing policies and candidates, including consolidation. Only learn confirmed, observable intent. Optimize and verify automatically. Save only verified rules. Skip ambiguous, read-only or one-off requests silently."
  ].join(" ")
}

const screened = (summaries: Record<string, string>) =>
  Object.fromEntries(Object.entries(summaries).filter(([key, value]) => safeText(key) && safeText(value)))

async function prompt({ event, session, transcript, start, passages }: Hook) {
  if (event?.kind === "prompt" && event.text) {
    const context = {
      prompt: event.text,
      annotations: event.annotations,
      mixed: (passages?.length ?? 0) > 1,
      recent: await recent(transcript, session).catch(() => ""),
      candidates: screened(await candidateSummaries()),
      policies: screened(await policySummaries())
    }
    const result = await Effect.runPromise(
      detect(context).pipe(Effect.provideService(requestPlanner, planSessionRequests),
        Effect.provide(DecisionModel.layer()), Effect.timeout("5 seconds"))
    )
    trace("learning", { family: "artifact", action: result?.action ?? "unavailable",
      rule: result?.candidate, probabilities: result?.probabilities })
    if (result) return {
      signal: result.action === "skip" ? undefined : "artifact-" + result.action,
      // Mint the private reference only if the combined hook uses it.
      get guidance() { return instruction(result, session, context.prompt, transcript) },
      // A work method can leave observable files. Sending a second learning
      // request on a mixed turn needs evidence of a separate convention.
      artifactEvidence: (result.probabilities.observable ?? 0) >= 0.6 &&
        (!context.mixed || !needsFileEvidence(result) || (result.probabilities.fileConvention ?? 0) >= .8)
    }
  } else if (start) {
    expireFeedback()
    await expireCandidates()
    const policies = screened(await policySummaries())
    if (!(await overlap(policies))) return
    return {
      guidance: "Use the lint-anything skill for an automatic policy review this session. Check active rules for shared intent. If confirmed, evaluate a consolidated draft with review.js and merge against every original example and a fresh pair. Retire originals only on success. Preserve unrelated work and respect read-only requests."
    }
  }
}

// Invalid events and unavailable models must never block a turn.
await runHook("prompt", prompt).catch(() => {})
