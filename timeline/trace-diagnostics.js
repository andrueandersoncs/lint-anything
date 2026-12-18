import { el, format, icon } from "./dom.js"
import { button, choice, count, empty, expand, grouped, heading, hosts, labels, listBox, muted,
  pair, price, stamp, sum } from "./trace-dom.js"

const duration = ms => ms >= 1000 ? format(ms / 1000) + " s" : format(ms) + " ms"
const local = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format
const eventName = e => labels[e.kind] ?? e.kind
const title = e => {
  if (!e.title || e.title === e.kind) return eventName(e)
  // Proposed operations and their outcomes can have identical text.
  return ["request", "result"].includes(e.kind) ? eventName(e) + " · " + e.title : e.title
}
const cost = events => events.every(e => e.cost != null) ? price(sum(events, "cost")) : "Unavailable"
const stack = (...items) => el("div", "tr-stack", ...items)
const values = rows => el("dl", "dg-values", ...rows.flatMap(([key, value]) =>
  [el("dt", "", key), el("dd", "", value)]))
const section = (label, summary, build) => expand(pair(heading(label), muted(summary)), build, "dg-section")
const link = (name, value, open) => button([el("span", "tr-preview", name),
  el("span", "dg-value", value), icon("right")], open, "dg-link")

function usage(events) {
  const partial = sum(events, "unmetered") > 0
  const tokens = sum(events, "tokens")
  return stack(values([
    ["Questions", format(sum(events, "questions"))],
    ["Provider requests", format(sum(events, "requests"))],
    ["Input tokens", partial ? (tokens ? format(tokens) + " reported, some missing" : "Unavailable") : format(tokens)],
    ["Estimated input cost", cost(events)]
  ]), expand("How costs are estimated", () => muted(
    "Estimates use reported input tokens and the decision model’s recorded price, assuming $0.10 per million for Gemini Decision 2 when no rate is recorded. Missing usage, missing rates or retries can prevent an estimate. Agent costs and account billing are separate.")))
}

function activity(hooks, open) {
  if (!hooks.length) return muted("Only helper runs were recorded. Run a task with the project hooks enabled to check for deliveries.")
  const result = stack(heading("Last recorded delivery of each hook"))
  for (const [host, events] of grouped(hooks, e => e.host)) {
    const latest = [...grouped(events, e => e.kind).values()].map(group => group.at(-1))
    result.append(el("section", "dg-list", muted(hosts[host] ?? host),
      ...latest.sort((a, b) => b.at - a.at).map(e => link(eventName(e), local(e.at), () => open(e)))))
  }
  result.append(muted("This history shows only retained deliveries. A missing entry can also mean the hook never ran or capture was paused."))
  return result
}

function modelUsage(events, open) {
  const result = usage(events)
  const active = events.filter(e => e.requests || e.questions)
  if (!active.length) return result
  const rows = el("div", "dg-list")
  const modes = [["requests", "Requests"], ["questions", "Questions"], ["tokens", "Input tokens"], ["cost", "Estimated cost"]]
  function rank(field) {
    active.sort((a, b) => (b[field] ?? -1) - (a[field] ?? -1))
    rows.replaceChildren(listBox(active, e => {
      const value = field === "cost" ? cost([e]) : field === "tokens" && e.unmetered ?
        (e.tokens ? format(e.tokens) + " reported" : "Unavailable") : format(e[field])
      return link(title(e), value, () => open(e))
    }, "", 10))
  }
  result.append(pair(heading("Usage by event"), choice("Rank events by", modes, "requests", rank)), rows)
  rank("requests")
  return result
}

// Helper runs can include long imports, so they never enter hook percentiles.
function latency(hooks, helpers, open) {
  const result = stack()
  for (const [label, entries] of [["Hook latency", hooks], ["Helper duration", helpers]]) {
    if (!entries.length) continue
    const sorted = entries.toSorted((a, b) => b.ms - a.ms)
    const mid = (sorted.length - 1) / 2
    const median = (sorted[Math.floor(mid)].ms + sorted[Math.ceil(mid)].ms) / 2
    const p95 = sorted[sorted.length - Math.ceil(sorted.length * .95)].ms
    result.append(heading(label), values([
      ["Events", format(sorted.length)], ["Median", duration(median)], ["95th percentile", duration(p95)]
    ]), el("div", "dg-list", listBox(sorted, e => link(title(e), duration(e.ms), () => open(e)), "", 10)))
  }
  return result
}

// The overview uses summaries only. Opening one event loads its recorded
// evidence, model batches, failed attempts and matching decisions on demand.
export function diagnostics(index, jump) {
  const events = index.events
  if (!events.length) return empty(index.enabled ? "No recorded activity yet." : "Capture is off. Enable it in capture settings to diagnose future activity.")
  const hooks = events.filter(e => e.host !== "helper")
  const helpers = events.filter(e => e.host === "helper")
  const gaps = events.filter(e => e.incomplete || e.skipped).reverse()
  const open = e => jump(e.id, undefined, undefined, undefined, "diagnostics")
  return el("div", "dg-sections",
    section("Hook activity", index.enabled ? count(hooks.length, "event") : "Capture paused",
      () => activity(hooks, open)),
    section("Skipped or incomplete events", gaps.length ? count(gaps.length, "event") : "None recorded", () =>
      gaps.length ? el("div", "dg-list", listBox(gaps, e =>
        link(title(e), e.skipped || "Incomplete evidence", () => open(e)), "", 10)) :
        muted("No retained events were marked skipped or incomplete.")),
    section("Decision model usage", count(sum(events, "requests"), "request"), () => modelUsage(events, open)),
    section("Slowest events", duration(Math.max(...events.map(e => e.ms))),
      () => latency(hooks, helpers, open)))
}

function batches(event, asks, jump) {
  const result = usage([event])
  const providers = asks.flatMap(ask => ask.providers)
  const requests = providers.flatMap(p => p.requests)
  const retries = requests.reduce((n, r) => n + Math.max(0, r.attempts.length - 1), 0)
  const cached = providers.reduce((n, p) => n + p.cached.length, 0)
  const duplicates = providers.reduce((n, p) => n + p.duplicates.length, 0)
  if (cached || duplicates || retries)
    result.append(values([["Cache hits", cached], ["Duplicate questions", duplicates], ["Retries", retries]]))
  if (!asks.length) return result
  result.append(heading("Decision batches"), el("div", "dg-list", listBox([...asks.entries()], ([i, ask]) => {
    const unanswered = ask.errors?.findIndex(Boolean) ?? -1
    const problem = ask.status !== "ok" ? ask.status : unanswered >= 0 ? "Missing answer" : ""
    const name = "Batch " + (i + 1) + " · " + ask.source
    const detail = [problem, duration(ask.ms)].filter(Boolean).join(" · ")
    return jump && ask.questions.length ?
      link(name, detail, () => jump(event.id, undefined, (i + 1) + "." + (Math.max(0, unanswered) + 1), undefined, "requests")) :
      pair(name, muted(detail))
  }, "", 10)))
  return result
}

export function eventDiagnostics(event, jump) {
  const asks = event.steps.filter(s => s.kind === "model")
  const notices = new Set()
  if (event.skipped) notices.add(event.skipped)
  for (const step of event.steps) {
    if (step.kind === "gap") notices.add(step.reason)
    if (step.kind === "unavailable") notices.add("Unavailable phase · " + step.phase)
    if (step.kind === "error") notices.add("Event processing failed")
    if (step.kind === "model" && step.status !== "ok") notices.add("Model batch " + step.status)
  }
  if (event.incomplete) notices.add("Incomplete evidence")
  const result = stack(notices.size ? el("div", "tr-hint", ...Array.from(notices, message => el("p", "", message))) : "",
    values([["Recorded by", hosts[event.host] ?? event.host], ["Time", local(event.at)],
      ["Elapsed", duration(event.ms)], ["Context supplied", count(event.guidance, "character")]]))
  if (event.graph?.length) {
    const bySource = grouped(event.graph, node => node.source)
    const metrics = [["asked", "New questions"], ["reused", "Reused answers"], ["inherited", "Inherited decisions"],
      ["pruned", "Pruned nodes"], ["unavailable", "Missing evidence"]]
    result.append(heading(event.incremental ? "Incremental matching" : "Full traversal"),
      values(metrics.filter(([key]) => bySource.has(key)).map(([key, label]) => [label, format(bySource.get(key).length)])))
  }
  const selectors = event.steps.filter(s => s.kind === "selector").sort((a, b) => b.ms - a.ms)
  if (selectors.length) result.append(expand("Selector timing by rule", () =>
    stack(muted("Rules can share one selector run. The timings can overlap."),
      el("div", "dg-list", listBox(selectors, s => {
        const detail = (s.status === "ok" ? "" : s.status + " · ") + duration(s.ms)
        return jump && event.rules?.some(r => r.project === s.rule) ?
          link(s.rule, detail, () => jump(event.id, s.rule, undefined, "artifact", "graph")) : pair(s.rule, muted(detail))
      }, "", 10)))))
  if (asks.length || event.requests || event.questions) result.append(batches(event, asks, jump))
  result.append(expand("Trace identifiers", () => values([
    ["Session", event.session], ["Event", event.id], ["Delivery", event.delivery],
    ["Revision", event.revision], ["Recorded at", stamp(event.at, true)]
  ].filter(([, value]) => value != null))))
  return result
}
