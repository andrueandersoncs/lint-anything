import { el, format, icon } from "./dom.js"
import { button, checkSubject, checkTarget, choice, code, count, expand, grouped, heading, hosts, labels, listBox, muted,
  pair, pre, price, stamp, sum } from "./trace-dom.js"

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

// A locally chosen file can be identified without retaining or uploading it.
function attachments(media) {
  const result = stack()
  for (const [i, m] of media.entries()) {
    const file = el("input", "")
    file.type = "file"
    file.hidden = true
    const answer = muted()
    answer.setAttribute("role", "status")
    file.onchange = async () => {
      const selected = file.files[0]
      if (!selected) return
      try {
        let same = false
        if (selected.size === m.bytes) {
          const hash = await crypto.subtle.digest("SHA-256", await selected.arrayBuffer())
          same = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("") === m.digest
        }
        answer.textContent = same ? "This file matches." : "Different file contents."
      } catch { answer.textContent = "Could not compare the selected file." }
      file.value = ""
    }
    result.append(el("div", "tr-record",
      pair(heading("Attachment " + (i + 1) + " · " + m.type), muted(format(m.bytes) + " bytes")),
      muted("SHA-256 · ", code(m.digest)), file,
      pair(button("Check a local file", () => file.click(), "tr-link"), answer)))
  }
  result.append(muted("Files are compared in this browser. The journal stores fingerprints and omits attachment contents."))
  return result
}

export function attachmentEvidence(ask, q) {
  return expand(count(ask.questions[q].mediaCount, "attachment"), () => {
    const result = stack()
    for (const p of ask.providers ?? []) {
      const index = p.duplicates.find(([id]) => id === q)?.[1] ?? q
      const request = p.requests.find(r => r.indices.includes(index))
      const media = request?.media ?? p.media?.[index]
      if (!media?.length) continue
      const source = request?.media ? "Request body" : p.cached.includes(index) ? "Cached answer" : "Local input"
      result.append(heading(p.model + " · " + source), attachments(media))
    }
    return result.childElementCount ? result : muted("Attachment fingerprints unavailable for this recording.")
  })
}

export function requestPayload(r) {
  if (!r.payload) return muted("Request body unavailable for this recording.")
  return expand("Request body", () => stack(
    muted("Provider fields and values in wire order. The digest above covers the original bytes."),
    pre(r.payload), r.media?.length ? attachments(r.media) : ""))
}

function usage(events) {
  const partial = sum(events, "unmetered") > 0
  const tokens = sum(events, "tokens")
  return stack(values([
    ["Yes/no checks", format(sum(events, "questions"))],
    ["Provider requests", format(sum(events, "requests"))],
    ["Input tokens", partial ? (tokens ? format(tokens) + " reported, some missing" : "Unavailable") : format(tokens)],
    ["Estimated input cost", cost(events)]
  ]), expand("How costs are estimated", () => muted(
    "Estimates use reported input tokens and the decision model’s recorded price, assuming $0.10 per million for Gemini Decision 2 when no rate is recorded. Missing usage, missing rates or retries can prevent an estimate. Agent costs and account billing are separate.")))
}

function activity(hooks, open, index) {
  const { installations = [], changes = [] } = index.health ?? {}
  const result = stack(muted(index.enabled ?
    "Run a task in a fresh session and refresh to confirm delivery. Project settings alone cannot confirm host trust or execution." :
    "Capture is off. Enable it in settings to check new deliveries. Earlier deliveries are shown below."))
  for (const { host, hooks: expected, path, unreadable } of installations) {
    const available = expected.filter(h => h.available).length
    const state = unreadable ? "Settings unreadable" : available + " of " + expected.length + " installed"
    const events = hooks.filter(e => e.host === host)
    const recent = events.at(-1)
    result.append(expand(pair(heading(hosts[host]), muted(state)), () => {
      const rows = stack(muted(path + " · Setup commands and scripts"))
      for (const hook of expected) {
        const last = events.findLast(e => e.registration === hook.name)
        const reason = unreadable ? "Unknown" : !hook.configured ? "No setup command" :
          !hook.available ? "Script missing" : "Configured"
        rows.append(last ? link(hook.name + " · " + reason, local(last.at), () => open(last)) :
          pair(hook.name, muted(reason + " · No identified delivery")))
      }
      return rows
    }))
    if (recent) result.append(link("Last recorded · " + eventName(recent), local(recent.at), () => open(recent)))
  }
  if (changes.length) result.append(expand("When was capture active?", () =>
    listBox(changes, c => pair(c.enabled ? "Enabled" : "Paused", muted(stamp(c.at, true))), "", 10)))
  return result
}

// The live state keeps its own revision counter even when tracing cannot
// start. Compare only bounded intervals. Cancellations can also advance the
// counter and concurrent events can complete out of order.
function revisionGaps(events) {
  const gaps = []
  for (const session of grouped(events, e => e.session).values()) {
    let revisions = new Map()
    function flush() {
      const rows = [...revisions.values()].sort((a, b) => a.revision - b.revision)
      for (let i = 1; i < rows.length; i++) {
        const missing = rows[i].revision - rows[i - 1].revision - 1
        if (missing > 0) gaps.push({ event: rows[i], missing })
      }
      revisions = new Map()
    }
    for (const event of session) {
      if (event.kind === "cancel" || event.revision === 1 && revisions.has(1)) flush()
      if (Number.isInteger(event.revision)) revisions.set(event.revision, event)
    }
    flush()
  }
  return gaps
}

function coverage(index, open) {
  const receipts = index.health?.receipts ?? []
  const recorded = new Set(receipts.filter(r => r.status === "saved").map(r => r.id))
  const absent = index.events.filter(e => !recorded.has(e.id)).length
  const pending = receipts.filter(r => r.status === "pending")
  const lost = receipts.filter(r => !["saved", "pending", "Evicted"].includes(r.status))
  const gaps = revisionGaps(index.events)
  return section("Capture coverage", receipts.length ? format(recorded.size) + " of " + format(receipts.length) + " linked" :
    "No receipts", () => {
    const details = stack(values([
      ["Hook and helper starts", format(receipts.length)],
      ["Linked recordings", format(recorded.size)],
      ["Unfinished", format(pending.length)],
      ["Skipped or failed", format(lost.length)],
      ["Removed by retention limits", format(receipts.filter(r => r.status === "Evicted").length)],
      ["Recordings without receipts", format(absent)]
    ]))
    const omitted = receipts.filter(r => r.status !== "saved").reverse()
    if (omitted.length) details.append(heading("Starts without a retained event"),
      listBox(omitted, r => pair(
        [hosts[r.host], r.channel, r.status === "pending" ? "In progress or interrupted" : r.status].join(" · "),
        muted(stamp(r.at, true))), "", 10))
    if (gaps.length) details.append(heading("Gaps in session history"),
      muted("The hook’s session counter advanced between these recordings. A pause, eviction, in-flight delivery or unavailable journal can account for missing steps."),
      listBox(gaps, ({event, missing}) => link(title(event), count(missing, "step") + " missing before this", () => open(event)), "", 10))
    details.append(muted("Receipts precede input validation and event storage. A hook excluded by its adapter can include an unsupported or out-of-scope delivery. A pending receipt can also mean the journal became unavailable."),
      muted("Counts cover the latest 4,000 starts within retention while capture was enabled. Earlier recordings may lack receipts. A host that never starts a hook or an unavailable journal can leave no record."))
    return details
  })
}

function modelUsage(events, open) {
  const result = usage(events)
  const active = events.filter(e => e.requests || e.questions)
  if (!active.length) return result
  const retries = active.filter(e => e.modelRetries).reverse()
  if (retries.length) result.append(expand("Retried requests", () => listBox(retries, e =>
    link(title(e), format(e.modelRetries) + (e.modelRetries === 1 ? " retry" : " retries"), () => open(e)))))
  const rows = el("div", "dg-list")
  const modes = [["requests", "Requests"], ["questions", "Yes/no checks"], ["tokens", "Input tokens"], ["cost", "Estimated cost"]]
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

// Candidate verification is offline and runs independently of the usage
// scan. The inspector links lead to the original decisions for review.
function refinements(events, jump, request) {
  const status = muted("Checking recorded conversations…")
  const body = stack()
  const section = expand(pair(heading("Rule refinements"), status), () => body, "dg-section")
  const byId = new Map(events.map(e => [e.id,e]))
  request("/traces", {action:"refinements"}).then(({proposals}) => {
    status.textContent = count(proposals.length,"proposal")
    if (!proposals.length) body.append(muted("No prompt-only change preserved all recorded outcomes across enough complete conversations."))
    for (const proposal of proposals) {
      const {rule, saved, examples, events} = proposal
      body.append(heading(rule + " · Match on the prompt alone"), code("evidence: [prompt]"),
        muted(count(saved,"fewer match check") + " in offline replay. All " + count(events,"event") +
          " agreed across " + count(examples.length,"conversation") + ". Review on fresh examples before activation."),
        expand("Inspect supporting conversations", () => listBox(examples, (id,i) => {
          const event = byId.get(id)
          return event ? link(title(event), i < 2 ? "Discovery" : "Held out",
            () => jump(id,rule,undefined,"session","graph")) : muted("Refresh to view the recording.")
        })))
    }
  }).catch(() => {
    status.textContent = "Unavailable"
    body.replaceChildren(muted("Could not verify the current rules against the retained recordings."))
  })
  return section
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

// Keep the journal scan off the conversation and project impact pages.
function cacheSection(events, jump, request) {
  const summary = muted("Calculating…")
  const body = stack()
  const section = expand(pair(heading("Cache effectiveness"), summary), () => body, "dg-section")
  section.classList.add("dg-cache")
  const byId = new Map(events.map(e => [e.id,e]))
  request("/traces", {action:"cache", ids:[...byId.keys()]}).then(report => {
    const {asked, reused, linked, avoided, tokens, cost, unpriced, unknownTokens, repeats} = report
    const total = asked + reused
    const rate = total ? (100 * reused / total).toFixed(2) + "%" : "Unavailable"
    summary.textContent = total ? rate + " of match scores reused" : "No scored conditions"
    const partial = linked < reused
    const estimate = (value, known) => (reused && !linked) || (avoided && !known) ? "Unavailable" :
      value + (partial || known < avoided ? " (partial)" : "")
    if (total) {
      body.append(values([
        ["Match scores reused", format(reused) + " of " + format(total)],
        ["Estimated requests avoided", estimate(format(avoided), avoided)],
        ["Estimated input tokens saved", estimate(format(tokens), avoided - unknownTokens)],
        ["Estimated input cost saved", estimate(price(cost), avoided - unpriced)]
      ]))
      if (partial) body.append(muted(count(reused - linked, "reused score") +
        " could not be linked to a complete request in the retained history."))
      body.append(expand("How savings are estimated", () => stack(
        muted("Reuse covers conditions scored now or reused from the preceding event. Skipped branches are excluded."),
        muted("One request can score many conditions. We count the original requests for each complete group reused, using their recorded input tokens and rates. Retries or missing usage can leave estimates incomplete."),
        muted("Gemini Decision 2 defaults to $0.10 per million input tokens. Estimates exclude coding agents and account billing."))))
    }
    const {paths,calls,reuse} = report
    body.append(heading("Unresolved instructions"),values([
      ["Distinct uncertain ancestors per event, summed",format(paths.parents)],
      ["Instructions waiting on parents",format(paths.blocked)],
      ["Uncertain match on the instruction itself",format(paths.direct)],
      ["Uncertain entry check",format(paths.entry)],
      ["Other unresolved instructions",format(paths.other)]
    ]), muted("A single uncertain parent can leave several children unasked. These counts measure uncertainty. Identifying a wrong delivery requires a separate expectation."))
    body.append(heading("Provider requests"),values([
      ["Matching",format(calls.match)],["Entry and enforcement checks",format(calls.guard)],
      ["Learning",format(calls.learning)],["Other or unclassified",format(calls.other)]
    ]),heading("Batch identity"),values([
      ["Learning batches reused",format(reuse.learning)],["Entry batches reused",format(reuse.guard)],
      ["Requests with a rule label in the question",format(report.embeddedLabels)],
      ["Different batches with identical input",format(report.sameInput)],
      ["Questions repeated with different neighbors or order",format(report.changedPeers)]
    ]),muted("The last three counts compare distinct successful matching and guard requests to the same provider. Repeated input alone cannot establish a safe cache hit. Older recordings lack learning attribution."))
    body.append(heading("Other reuse in recorded model checks"), values([
      ["Compatibility reviews reused", report.reviews ? format(report.reviewHits) + " of " + format(report.reviews) : "No reviews"],
      ["Answers from the project cache", format(report.cached)],
      ["Duplicate checks combined", format(report.duplicates)]
    ]))
    body.append(heading("Repeated model requests"), muted(
      "Identical requests sent again to the same model, excluding retries. Independent checks can be intentional."))
    const misses = report.incompleteMatches
    if (misses.length) body.append(link("Repeated match requests with incomplete evidence and reuse off",
      format(misses.length), () => jump(misses[0], undefined, undefined, undefined, "evidence")))
    const inspect = (label, loc) => link(title(byId.get(loc.event)), label,
      () => jump(loc.event, undefined, loc.question, undefined, "requests"))
    const names = {Match:"Rule matching", Compatible:"Instruction compatibility", Conflict:"Instruction conflicts",
      Guard:"Conditions", Violation:"Violations", Compliance:"Compliance", Resolved:"Corrections"}
    const groups = grouped(repeats, r => names[r.repeat.check] ?? eventName(byId.get(r.repeat.event)))
    if (!groups.size) body.append(muted("No repeated requests found."))
    for (const [name,rows] of [...groups].sort((a,b) => b[1].length - a[1].length)) {
      const usage = rows.every(r => r.tokens != null) ? " · " + count(sum(rows,"tokens"),"input token") : ""
      body.append(expand(pair(name, muted(count(rows.length,"repeat") + usage)), () =>
        el("div","dg-list",listBox(rows.sort((a,b) => (b.tokens ?? -1) - (a.tokens ?? -1)), r =>
          el("div","tr-record",inspect("First recorded", r.original),
            inspect(r.tokens == null ? "Repeated" : "Repeated · " + count(r.tokens,"input token"), r.repeat)), "", 6))))
    }
  }).catch(() => {
    summary.textContent = "Unavailable"
    body.replaceChildren(muted("Could not analyze retained requests. Refresh the dashboard to try again."))
  })
  return section
}

export function diagnostics(index, jump, request) {
  const events = index.events
  const hooks = events.filter(e => e.host !== "helper")
  const helpers = events.filter(e => e.host === "helper")
  const gaps = events.filter(e => e.incomplete || e.skipped).reverse()
  const open = e => jump(e.id, undefined, undefined, undefined, "diagnostics")
  return el("div", "dg-sections",
    section("Hook activity", index.enabled ? count(hooks.length, "event") : "Capture paused",
      () => activity(hooks, open, index)),
    coverage(index, open),
    section("Skipped or incomplete events", gaps.length ? count(gaps.length, "event") : "None recorded", () =>
      gaps.length ? el("div", "dg-list", listBox(gaps, e =>
        link(title(e), e.modelErrors?.join(", ") || e.skipped || "Incomplete evidence", () => open(e)), "", 10)) :
        muted("No retained events were marked skipped or incomplete.")),
    events.length ? section("Decision model usage", count(sum(events, "requests"), "request"), () => modelUsage(events, open)) : "",
    events.length ? cacheSection(events, jump, request) : "",
    events.length ? refinements(events, jump, request) : "",
    events.length ? section("Slowest events", duration(Math.max(...events.map(e => e.ms))),
      () => latency(hooks, helpers, open)) : "")
}

function groupName(ask, rules) {
  const targets = ask.questions.map(item => checkTarget(ask, item)).filter(Boolean)
  if (!targets.length) return ask.source === "session" ? "Session checks" : "Source “" + ask.source + "”"
  const ids = [...new Set(targets.map(t => t[2]))]
  const subjects = ids.slice(0, 2).map(id => checkSubject(rules, id))
  const purpose = targets[0][1] === "Match" ? "" : ["Compatible","Conflict"].includes(targets[0][1]) ? "Compatibility · " :
    targets[0][1] === "Guard" ? "Conditions · " : "Agent behavior · "
  return purpose + subjects.join(" + ") + (ids.length > 2 ? " + " + (ids.length - 2) + " more" : "")
}

function batches(event, asks, jump) {
  const result = usage([event])
  const providers = asks.flatMap(ask => ask.providers)
  const requests = providers.flatMap(p => p.requests)
  const retries = requests.reduce((n, r) => n + Math.max(0, r.attempts.length - 1), 0)
  const cached = providers.reduce((n, p) => n + p.cached.length, 0)
  const duplicates = providers.reduce((n, p) => n + p.duplicates.length, 0)
  if (cached || duplicates || retries)
    result.append(values([["Cache hits", cached], ["Duplicate checks", duplicates], ["Retries", retries]]))
  if (!asks.length) return result
  const rules = new Map(event.rules?.map(rule => [rule.id, rule]))
  result.append(heading("Model checks grouped by shared input"), el("div", "dg-list", listBox([...asks.entries()], ([i, ask]) => {
    const unanswered = ask.errors?.findIndex(Boolean) ?? -1
    const problem = ask.status !== "ok" ? ask.status : unanswered >= 0 ? ask.errors[unanswered] : ""
    const name = groupName(ask, rules)
    const requests = ask.providers.reduce((n, p) => n + p.requests.length, 0)
    const detail = [problem, count(ask.questions.length, "check"), count(requests, "request"),
      duration(ask.ms)].filter(Boolean).join(" · ")
    return jump && ask.questions.length ?
      link(name, detail, () => jump(event.id, undefined, (i + 1) + "." + (Math.max(0, unanswered) + 1), undefined, "requests")) :
      pair(name, muted(detail))
  }, "", 10)))
  return result
}

export function eventDiagnostics(event, jump) {
  const asks = event.steps.filter(s => s.kind === "model")
  const notices = new Set()
  // The event header already shows the skip or evidence warning in every tab.
  if (event.skipped) for (const reason of event.modelErrors ?? []) notices.add("Decision model · " + reason)
  for (const step of event.steps) {
    if (step.kind === "gap") notices.add(step.reason)
    if (step.kind === "unavailable") notices.add("Unavailable phase · " + step.phase)
    if (step.kind === "error") notices.add("Event processing failed")
    if (step.kind === "model" && step.status !== "ok" && !event.modelErrors?.includes(step.status))
      notices.add("Model check group " + step.status)
  }
  const result = stack(notices.size ? el("div", "tr-hint", ...Array.from(notices, message => el("p", "", message))) : "",
    values([["Recorded by", hosts[event.host] ?? event.host], ["Time", local(event.at)],
      ["Elapsed", duration(event.ms)], ["Context supplied", count(event.guidance, "character")]]))
  if (event.graph?.length) {
    const bySource = grouped(event.graph, node => node.source)
    const metrics = [["asked", "Conditions submitted for scoring"], ["reused", "Conditions with reused scores"],
      ["inherited", "Checks without a separate condition"], ["pruned", "Checks excluded by parent conditions"],
      ["unavailable", "Checks skipped for missing evidence"]]
    result.append(heading(event.incremental ? "Rule matching · With score reuse" : "Rule matching · Without score reuse"),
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
  if (asks.length || event.requests || event.questions) result.append(heading("Decision model usage"), batches(event, asks, jump))
  result.append(expand("Trace identifiers", () => values([
    ["Session", event.session], ["Event", event.id], ["Delivery", event.delivery],
    ["Revision", event.revision], ["Recorded at", stamp(event.at, true)]
  ].filter(([, value]) => value != null))))
  return result
}
