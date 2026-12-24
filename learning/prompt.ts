import { recent } from "./transcript.ts"
import { reviewFiles, fileView, verifyFile, type Detection } from "./detect.ts"
import { candidateSummaries, expireCandidates } from "./catalog.ts"
import { overlap, policySummaries } from "./maintenance.ts"
import { expireFeedback, rememberPrompt } from "../timeline/feedback.ts"
import { runHook, unavailable, type PromptActions } from "../session/runtime.ts"
import { safeText } from "../session/privacy.ts"
import { trace } from "../timeline/trace.ts"
import { checkContinuation, discover } from "../session/learning.ts"
import { sourceIncident } from "../session/learning-store.ts"

const guidance = {
  "false-positive":
    'Investigate the disputed finding. To recover queued examples during authorized review, send {"reviews":"<rule name>"} on stdin to confirm.js with Bun. This reruns that selector. Verify each location against the rule before labeling it. Keep compliant code unchanged and add confirmed examples as passes.',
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
    "Use the packaged helpers in node_modules/@andrueandersoncs/lint-anything/dist/scripts with Bun and JSON on stdin. Before editing capture the affected working file verbatim, including uncommitted changes and its repository-relative path. Complete the user's request first.",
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

const prompt: PromptActions = {
  async discover(hook, delivery, rules, ask, priorBlocks) {
    const {session, passages} = hook
    // Claude writes the transcript asynchronously. Immediately after a
    // rewind its newest row can still belong to the discarded branch.
    const transcript = hook.host === "claude" && delivery.state.history?.generation &&
      delivery.state.events.length === 1 ? undefined : hook.transcript
    const event = delivery.state.events.at(-1)!
    if (!event.text || event.incomplete) return {lesson:{restricted:true},withheld:"Learning restricted"}
    await checkContinuation(delivery.state,ask)
    // Wrapped answers may restrict earlier feedback even when they cannot
    // independently supply a practice. Do not open discovery on those.
    if (hook.annotated && !passages?.length) return {}
    const turn = await discover([...delivery.prior,event],ask,passages,sourceIncident(delivery.session,hook.turn,hook.id),hook.host)
    if (!turn) return {lesson:{restricted:true},withheld:"Learning restricted"}

    // The common graph decides which evidence to collect. Only the file
    // branch needs a transcript and examples of existing project policies.
    async function files(prompt:string) {
      const [conversation,candidates,policies] = await Promise.all([
        recent(transcript,session).catch(()=>""), candidateSummaries(), policySummaries()
      ])
      const context = {
        prompt, host:hook.host, annotations:event.annotations, mixed:(passages?.length ?? 0)>1,
        recent:conversation, candidates:screened(candidates), policies:screened(policies)
      }
      const view = fileView(context)
      return {context,state:view.state,initial:await reviewFiles(view,ask)}
    }
    const [lesson, branch] = await Promise.all([
      turn.practice(delivery.session,rules,delivery.id,priorBlocks,delivery.previousInvitation),
      turn.files ? files(event.text).catch(()=>unavailable("artifact")) : undefined
    ])
    if (!turn.files || lesson?.restricted) return {lesson:{...lesson,restricted:true},withheld:"Learning restricted"}
    if (!branch) return {lesson}
    const {context,state,initial} = branch
    const practiceOffered = !!lesson?.guidance && !lesson.nominationOnly
    const result = initial.action==="skip" ? initial :
      await verifyFile(context,state,initial,turn.ask,practiceOffered).catch(()=>unavailable("artifact"))
    if (!result) return {lesson}
    trace("learning", {family:"artifact",action:result.action,rule:result.candidate,probabilities:result.probabilities})
    if (result.action==="skip") return {lesson,observe:turn.observe && (!practiceOffered || lesson?.observe === true)}
    return {lesson,artifact:{
      signal:"artifact-"+result.action,
      instruction:()=>instruction(result,session,context.prompt,transcript)
    }}
  },
  async start() {
    expireFeedback()
    await expireCandidates()
    const policies = screened(await policySummaries())
    if (!(await overlap(policies))) return
    return {
      guidance: "Use bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review.js for an automatic policy review this session. Check active rules for shared intent. If confirmed, evaluate a consolidated draft with review.js and merge against every original example and a fresh pair. Retire originals only on success. Preserve unrelated work and respect read-only requests."
    }
  }
}

// Invalid events and unavailable models must never block a turn.
await runHook("prompt", prompt).catch(() => {})
