// Instrument existing decisions only. A trace must never run selectors,
// evaluate a lazy learning offer, send an extra request or change the reply.
import { trace, tracing, withTrace } from "../src/trace-scope.ts"
import type { ModelTrace } from "../src/model-trace.ts"
import type { Reply } from "../session/types.ts"
import { maxTraceBytes } from "./trace-size.ts"
import { beginTrace, discardTrace, storeTrace } from "./trace-store.ts"
import { modelHealth } from "./trace-health.ts"
import { redactViewer } from "./privacy.ts"
import type { TraceEvent, TraceSummary } from "./trace-types.ts"

export { trace, tracing }
export function eventFields(fields: Partial<TraceEvent>) { trace("fields", fields) }

// Capability tokens are for the host only. Leave the decisions and original
// character counts intact. Evidence has already gone through its source hook.
function withoutKeys(text: string) {
  return redactViewer(text)
    .replace(/(\bsource(?: token)? )\b[a-f0-9]{32}\b/gi, "$1[private]")
    .replace(/("check"\s*:\s*")[a-f0-9-]{36}"/gi, '$1[private]"')
}
function privateFields(_key: string, value: unknown) {
  return typeof value === "string" ? withoutKeys(value) : value
}

export function response(reply: Reply, output?: object) {
  if (!tracing()) return
  // Count only the channel actually selected by the host adapter.
  const wire = JSON.stringify(output ?? null)
  const sent = (part?: string) => !!part && wire.includes(JSON.stringify(part))
  const text = [reply.block, reply.guidance, reply.warning].find(sent)
  eventFields({ reply, guidance: text?.length ?? 0, blocked: sent(reply.block) })
  trace("host", { output: output ?? null })
}

function meter(event: TraceEvent, model: ModelTrace) {
  event.questions += model.questions.length
  modelHealth(event, model)
  for (const p of model.providers) {
    const price = p.inputTokenPrice ?? (p.format === "gemini" && p.model === "gemini-decision-2" ? 1e-7 : undefined)
    for (const r of p.requests) {
      event.requests++
      event.tokens += r.tokens ?? 0
      event.unmetered += Math.max(0,r.attempts.length-1) + Number(r.tokens == null)
      if (price === undefined || r.tokens == null || r.attempts.length !== 1) event.cost = null
      else if (event.cost !== null) event.cost += r.tokens * price
    }
  }
}

function finish(event: TraceEvent, epoch: string) {
  if (event.modelErrors?.length) event.incomplete = true
  const { graph, steps, decisions, observations = [], prefix, rules, sessionReply, reply,
    event: input, versions, ...metadata } = event
  const summary: TraceSummary = metadata
  summary.title = (input?.text || input?.tool || summary.title || event.kind).slice(0,160)
  summary.matched = observations.map(o => o.rule)
  summary.sent = observations.filter(o => o.disclosed).map(o => o.rule)
  summary.passes = observations.filter(o => o.verdict === "pass" && !o.missing &&
    (o.stage === "stop" || o.stage === "result")).map(o => o.rule)
  summary.violations = observations.filter(o => o.verdict === "violation" && !o.missing).map(o => o.rule)
  summary.interventions = observations.filter(o => o.intervened).map(o => o.rule)
  summary.corrections = observations.filter(o => o.resolves).map(o => o.rule)
  const touched = new Set([...summary.matched, ...summary.learned ?? [], ...summary.repeats ?? []])
  const wording = new Map<string,string[]>()
  for (const r of rules ?? []) {
    if (!touched.has(r.id) || !r.body) continue
    const key = r.body.trim().replace(/\s+/g," ")
    const group = wording.get(key) ?? []
    group.push(r.id)
    wording.set(key,group)
  }
  summary.overlap = [...wording.values()].filter(g => g.length>1)
  const artifacts = new Map<string,string>()
  const artifactRules = new Set<string>(summary.fixes)
  for (const rule of rules ?? []) if (rule.project) artifactRules.add(rule.project)
  summary.artifactPasses = []
  summary.artifactViolations = []
  summary.artifactReviews = []
  summary.artifactInterventions = []
  for (const step of steps) {
    if (step.family === "artifact" && typeof step.candidate === "string") artifactRules.add(step.candidate)
    if (typeof step.rule === "string") {
      if (step.kind === "lifecycle" && typeof step.action === "string" &&
        (step.family === "session" || step.family === "artifact")) {
        (summary.lifecycle ??= []).push({ rule: step.rule, family: step.family, action: step.action,
          incident: typeof step.incident === "string" ? step.incident : undefined })
      }
      touched.add(step.rule)
      if (step.kind === "artifact" || step.kind === "selector" || step.family === "artifact")
        artifactRules.add(step.rule)
      if (step.kind === "artifact" && typeof step.version === "string" && Array.isArray(step.findings)) {
        artifacts.set(step.rule,step.version)
        if (step.findings.some(f => f.verdict === "violation")) {
          summary.artifactViolations.push(step.rule)
          if (!step.followUp && event.blocked) summary.artifactInterventions.push(step.rule)
        } else if (step.findings.length && step.findings.every(f => f.verdict === "pass"))
          summary.artifactPasses.push(step.rule)
        else if (step.findings.length) summary.artifactReviews.push(step.rule)
      }
    }
  }
  summary.artifacts = Array.from(artifacts.keys())
  summary.artifactRules = Array.from(artifactRules)
  summary.artifactVersions = { ...summary.artifactVersions, ...Object.fromEntries(artifacts) }
  summary.sessionRules = graph?.map(n => n.id).filter(id => !id.startsWith("@")) ?? summary.matched
  summary.rulesTouched = [...new Set([...touched,...summary.sessionRules,...artifactRules])]
  summary.versions = versions ?? Object.fromEntries(observations.map(o => [o.rule,o.version]))
  summary.learning = !!summary.offers || !!input?.signals?.includes("practice-recovery") || steps.some(s=>s.kind==="experience")
  Object.assign(event, summary, { versions: versions ?? summary.versions })
  const details = JSON.stringify(event, privateFields)
  const brief = JSON.parse(JSON.stringify(summary, privateFields)) as TraceSummary
  if (Buffer.byteLength(details) > maxTraceBytes) {
    brief.incomplete = true
    brief.skipped = "Event detail exceeded 16 MiB"
    storeTrace(brief,JSON.stringify({ ...brief, steps: [] }),epoch)
  } else storeTrace(brief,details,epoch)
}

export async function capture<T>(kind: string, run: () => Promise<T>, meta: Partial<TraceEvent> = {},
  ticket = beginTrace("helper", kind)) {
  if (!ticket) return run()
  const { id, epoch } = ticket
  const event: TraceEvent = {
    id, kind, at: Date.now(), ms: 0, host: "helper", session: id,
    title: "", steps: [], matched: [], sent: [], rulesTouched: [], guidance: 0,
    blocked: false, learning: false, requests: 0, questions: 0, tokens: 0, unmetered: 0, cost: 0,
    ...meta
  }
  const start = performance.now()
  let size = 0
  const record = (name: string, data: object) => {
    if (name === "fields") { Object.assign(event, data); return }
    if (name === "model") meter(event, data as ModelTrace)
    // Large historical imports can run for minutes. Keep a visible gap
    // instead of retaining an unbounded question stream in hook memory.
    if (size > 14*1024*1024) return
    size += Buffer.byteLength(JSON.stringify(data))
    if (size > 14*1024*1024) {
      event.incomplete = true
      event.steps.push({kind:"gap", at:Date.now(), reason:"Event trace limit reached"})
      return
    }
    event.steps.push({ ...data, kind:name, at:Date.now() })
  }
  try {
    return await withTrace(record, run)
  } catch (error) {
    event.incomplete = true
    record("error", { status: "failed" })
    throw error
  } finally {
    try {
      event.ms = Math.round((performance.now() - start)*100)/100
      finish(event, epoch)
    } catch { discardTrace(ticket, "Write failed") }
  }
}
