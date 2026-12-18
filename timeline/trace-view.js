import { el, format, icon } from "./dom.js"
import {
  button, choice, code, count, empty, expand, field, grouped, heading, hint, hosts, labels, listBox, muted,
  pair, panel, pre, price, row, search, stamp, statStrip, status, sum, tabs
} from "./trace-dom.js"
import { evidence, graphView, inspector } from "./trace-inspector.js"
import { burden, lifecycle, noteForm, noteList } from "./trace-insights.js"
import { replay } from "./trace-compare.js"

const metrics = {
  matched: "Applicable", sent: "Guidance sent", learned: "Verified learning", conclusive: "Conclusive checks",
  violations: "Violations", interventions: "Interventions",
  corrections: "Verified corrections", repeats: "Repeated feedback", fixed: "Confirmed artifact fixes"
}

function include(e, filter) {
  if (!filter) return true
  const { metric, since, rule, version, delivery, scope } = filter
  if (since && e.at < Date.parse(since)) return false
  if (version && (scope === "artifact" ? e.artifactVersions : e.versions)?.[rule] !== version) return false
  if (delivery && e.delivery !== delivery) return false
  // A single delivery can check several rules with different outcomes.
  const includes = ids => !!(rule ? ids?.includes(rule) : ids?.length)
  if (metric === "learned") return e.family === scope && includes(e.learned)
  if (metric === "fixed") return scope === "artifact" && includes(e.fixes)
  if (metric === "conclusive") return scope === "session" && (includes(e.passes) || includes(e.violations))
  if (metric) return scope === "session" && includes(e[metric])
  const considered = scope === "artifact" ? e.artifactRules ?? e.artifacts : e.sessionRules ?? e.matched
  return !rule || includes(considered) || (e.family === scope && includes(e.rulesTouched))
}

const eventTitle = e => [labels[e.kind] || e.kind, e.annotated && "annotation", e.followUp && "follow-up"].filter(Boolean).join(" · ")
const amount = events => [
  [format(sum(events, "requests")), "requests"], [format(sum(events, "questions")), "questions"],
  [format(sum(events, "tokens")), sum(events, "unmetered") ? "known input tokens" : "input tokens"],
  [price(events.every(e => e.cost != null) ? sum(events, "cost") : null), "estimated"]
]

function settings(index, save) {
  const retention = Object.assign(el("input", ""), { type: "number", min: "1", max: "30", value: String(index.days) })
  const on = el("input", "")
  on.type = "checkbox"
  on.checked = index.enabled
  const update = button("Save settings", async () => {
    if (!retention.reportValidity()) return
    const days = retention.valueAsNumber
    if (days < index.days && index.events.length && !confirm("Remove captured events and annotations older than " + days + " days?")) return
    update.disabled = true
    await save({ action: "capture", enabled: on.checked, days })
    update.disabled = false
  }, "tr-action")
  retention.required = true
  const clear = button("Clear trace history", async () => {
    if (confirm("Delete all retained traces and their annotations for this checkout? Rules, impact metrics and capture settings will stay unchanged."))
      await save({ action: "clear" })
  }, "tr-link")
  clear.disabled = !index.events.length
  return panel(heading("Local capture"),
    el("p", "", "Record future hook events, decisions, model inputs and answers, and supported helper runs for this checkout. Inputs can include private prompts, replies, source code and authorized history excerpts. The recorder uses the evidence already supplied, without another screening pass."),
    hint("Traces store model inputs in plain text, including excerpts from authorized history imports. These copies remain separate from encrypted history snapshots until they expire or you clear the traces."),
    muted("Private local storage · " + (index.bytes / 1048576).toFixed(2) + " of " + (index.limit / 1048576) +
      " MiB · Up to 2,000 events. Older events and attached annotations expire first."),
    row(el("label", "tr-checkbox", on, "Capture future events"),
      field("Keep for 1–30 days", retention), update, clear))
}

function sessionList(index, filter, jump, reset, openRule) {
  const groupedEvents = grouped(index.events, e => e.session)
  const choices = [["all", "Any event"], ["quiet", "No guidance"], ["sent", "With guidance"],
    ["blocked", "Blocked"], ["learning", "Learning offers"], ["missing", "Evidence gaps"], ["helper", "Helper activity"]]
  const view = el("div", "tr-stack")
  let query = "", mode = "all"
  const modeFilter = e => mode === "all" || (mode === "quiet" ? !e.guidance :
    mode === "sent" ? e.guidance : mode === "missing" ? e.skipped || e.incomplete :
    mode === "helper" ? e.host === "helper" : e[mode])
  const picker = choice("Filter events", choices, mode, value => { mode = value; render() })
  const results = el("div", "tr-stack")
  const find = search("Session, text, host or rule", value => { query = value; render() })
  if (filter) view.append(el("div", "tr-hint",
    pair(row(status(filter.scope === "session" ? "Session rules" : "Artifact rules", "accent"),
      [metrics[filter.metric], filter.rule, filter.version, filter.delivery, filter.since && "Since " + filter.since].filter(Boolean).join(" · ")),
    button("Clear filter", reset, "tr-link")),
    muted("These are retained events related to the selected metric. A metric can count a single opportunity across many events. Earlier, expired or incomplete evidence may be missing."),
    filter.rule ? button("View rule lifecycle", () => openRule(filter.rule, filter.scope), "tr-link") : ""))
  view.append(pair(heading("Captured sessions"), row(find, picker)), results)
  function render() {
    const relevant = index.events.filter(e => include(e, filter) && modeFilter(e) &&
      (!query || [e.title, e.session, eventTitle(e), hosts[e.host], ...e.rulesTouched, ...e.sessionRules ?? []].join(" ").toLowerCase().includes(query)))
    const rows = [...grouped(relevant, e => e.session).values()].sort((a, b) => b.at(-1).at - a.at(-1).at)
    const groups = listBox(rows, entries => {
      const event = entries[0]
      const all = groupedEvents.get(event.session)
      const title = all.find(e => e.kind === "prompt")?.title || event.title || eventTitle(event)
      const filtered = entries.length !== all.length
      const first = filtered ? entries[0] : entries.findLast(e => e.sent.length || e.blocked) ?? entries.at(-1)
      const launched = button([pair(heading(title), icon("right")), muted([hosts[event.host], event.session.slice(0, 8),
        stamp(entries.at(-1).at)].join(" · ")), statStrip([
        [filtered ? entries.length + " / " + all.length : entries.length, filtered ? "matching events" : "events"],
        [sum(entries, "requests"), "requests"], [sum(entries, "guidance"), "context characters"],
        [entries.filter(e => e.blocked).length, "blocks"]])],
      () => jump(first.id, filter?.rule, undefined, filter?.scope), "tr-card")
      return el("div", "tr-stack", launched, filtered ? expand("Matching events", () =>
        listBox(entries, e => button([eventTitle(e), muted(stamp(e.at)), el("span", "tr-preview", e.title)],
          () => jump(e.id, filter?.rule, undefined, filter?.scope), "tr-card"))) : "")
    }, "No captured events match this selection.")
    results.replaceChildren(statStrip([[rows.length, "sessions"], [relevant.length, "events"], ...amount(relevant)]), groups)
  }
  render()
  return view
}

function hookReply(event) {
  const response = event.steps.find(s => s.kind === "host")
  const section = panel(heading("Combined hook response"),
    muted("The host may not report delivery. Private handles are omitted."))
  if (response) section.append(pre(response.output ?? "No host output"))
  else section.append(muted("Host response unavailable for this event."))
  if (event.reply) section.append(expand("Prepared guidance, block and warning", () => pre(event.reply)))
  if (event.sessionReply) section.append(expand("Session rules only", () => pre(event.sessionReply)))
  return section
}

function eventSummary(event) {
  const view = el("div", "tr-stack")
  if (event.skipped || event.incomplete) view.append(hint(event.skipped || "Incomplete evidence. A missing result cannot establish compliance."))
  const intro = el("div", "tr-text", event.event?.text || event.title || eventTitle(event))
  if (intro.textContent.length > 250) view.append(expand(intro.textContent.slice(0, 220) + "…", () => intro))
  else view.append(intro)
  const label = event.blocked ? "Blocked" : event.guidance ? "Context supplied" : "No context supplied"
  const box = el("div", "tr-answer" + (event.blocked ? " tr-alert" : !event.guidance ? " tr-quiet" : ""),
    el("b", "", label + " · " + [count(event.sent.length, "disclosure"), count(event.offers ?? 0, "learning offer"),
      format(event.guidance) + " characters"].join(" · ")))
  const wire = JSON.stringify(event.steps.find(step => step.kind === "host")?.output ?? null)
  const reply = [event.reply?.block, event.reply?.guidance, event.reply?.warning]
    .find(text => !!text && wire.includes(JSON.stringify(text)))
  if (event.guidance && reply) box.append(reply.length > 260 ? expand(reply.slice(0, 220) + "…", () => pre(reply)) :
    el("div", "tr-text", reply))
  const stats = [...amount([event]), [format(event.ms), "ms elapsed"]]
  if (event.incremental != null) stats.push([event.incremental ? "Incremental" : "Full", "matching"])
  view.append(statStrip(stats), box)
  for (const ids of event.overlap ?? []) view.append(hint("Same instruction · " + ids.join(", ")))
  return view
}

export function traceExplorer(container, request, back) {
  let index, generation = 0, filter, records, selected, node, question, target
  let tab = "sessions", view, prefs = false
  const notice = el("div", "")
  notice.setAttribute("role", "alert")
  function fail(e) {
    notice.replaceChildren(hint(e.message || "Trace unavailable. Refresh the dashboard and try again."))
    notice.scrollIntoView({ block: "nearest" })
  }
  async function save(payload) {
    const token = ++generation
    try {
      const fresh = await request("/traces", payload)
      if (token !== generation) return
      index = fresh
      prefs = false
      if (payload.action === "capture" || payload.action === "clear") records = null
      render()
    } catch (e) {
      if (generation === token) fail(e)
    }
  }
  const remove = key => save({ action: "remove", key })
  async function download(annotation) {
    if (!confirm("Save a local JSON evaluation example? It can contain private prompts, rule definitions, model inputs and source code. This does not train a model or activate a rule.")) return
    const summary = index.events.find(e => e.id === annotation.id)
    try {
      const result = await request("/traces?session=" + encodeURIComponent(summary.session))
      const event = result.events.find(e => e.id === annotation.id)
      if (!event) throw new Error("Trace unavailable.")
      const [b, q] = annotation.question?.split(".").map(n => Number(n) - 1) ?? []
      const batch = event.steps.filter(s => s.kind === "model")[b]
      const selected = new Set([...event.matched, annotation.rule])
      const definitions = new Map(event.rules?.map(r => [r.id, r]))
      for (const key of selected) for (const parent of definitions.get(key)?.parents ?? []) selected.add(parent)
      const example = {
        annotation, host: event.host, kind: event.kind, at: stamp(event.at), prefix: event.prefix, event: event.event,
        rules: annotation.family === "artifact" ? undefined : event.rules?.filter(r => selected.has(r.id)),
        artifacts: annotation.family === "session" ? undefined : event.steps.filter(s =>
          s.kind === "artifact" && (!annotation.rule || s.rule === annotation.rule)),
        question: batch && { input: batch.state, question: batch.questions[q], score: batch.scores[q], error: batch.errors[q] },
        observed: { decisions: event.decisions, sent: event.sent, reply: event.reply, incomplete: event.incomplete }
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(example, null, 2)], { type: "application/json" }))
      const link = Object.assign(el("a", ""), { href: url, download: "trace-" + annotation.key + ".json" })
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (error) { fail(error) }
  }
  function switchTab(next) {
    generation++
    tab = next
    records = null
    prefs = false
    render()
  }
  function openRule(id, family = "session") {
    target = { id, family }
    switchTab("life")
  }
  async function jump(id, rule, q, family) {
    const entry = index.events.find(e => e.id === id)
    if (!entry) return fail(new Error("This trace is no longer available."))
    const token = ++generation
    if (!records || records[0]?.session !== entry.session) {
      try {
        notice.replaceChildren(muted("Reading session…"))
        const result = await request("/traces?session=" + encodeURIComponent(entry.session))
        if (token !== generation) return
        records = result.events
      } catch (e) {
        if (generation === token) fail(e)
        return
      }
    }
    selected = records.findIndex(e => e.id === id)
    if (selected < 0) {
      records = null
      return fail(new Error("Expired or unavailable trace. Refresh the dashboard."))
    }
    tab = "sessions"
    const event = records[selected]
    node = rule
    question = q?.split(".").map(v => Number(v) - 1)
    view = question ? "requests" : family === "artifact" ? "evidence" : event.graph?.length ? "graph" :
      event.steps.some(s => s.kind === "model") ? "requests" : "evidence"
    render()
    container.querySelector(".tr-detail")?.scrollIntoView({ block: "nearest" })
  }
  function selectedSession() {
    const event = records[selected]
    // Stay on a manually selected branch across events, but open replay
    // on the rule being inspected even when the graph selected it for us.
    let inspected = node
    const asks = event.steps.filter(s => s.kind === "model")
    const annotations = index.annotations.filter(a => a.id === event.id)
    const holder = el("div", "tr-stack")
    const tabHolder = el("div", "")
    const content = el("div", "")
    const editor = el("div", "")
    const jumpNode = (id, rule) => jump(id, rule)
    function annotate(rule, q, family) {
      const batch = q && asks[Number(q.split(".")[0]) - 1]
      if (batch && !family && (event.artifactRules ?? event.artifacts)?.includes(batch.source)) {
        family = "artifact"
        rule = batch.source
      }
      return button([icon("flag"), q ? "Annotate question" : rule ? "Annotate rule" : "Annotate event"], () => {
        editor.replaceChildren(noteForm(event, rule, q, family ?? event.family, save, () => editor.replaceChildren()))
        editor.querySelector("select").focus({ preventScroll: true })
        editor.scrollIntoView({ block: "nearest" })
      }, "tr-link")
    }
    function show(next) {
      view = next
      tabHolder.replaceChildren(tabs([
        ["graph", "Matching graph"], ["requests", "Model requests (" + event.requests + ")"],
        ["evidence", "Evidence and checks"], ["response", "Hook response"], ["replay", "Replay session"]
      ], view, value => { question = undefined; show(value) }, "Inspect this event"))
      const openQuestions = (b, q) => { question = [b, q]; show("requests") }
      content.replaceChildren(view === "graph" ? graphView({ event, prior: records.slice(0, selected), node, annotate,
        onSelect: (id, initial) => { inspected = id; if (!initial) node = id }, openQuestions, openRule, jump: jumpNode }) :
        view === "requests" ? inspector(asks, annotate, question) :
        view === "response" ? hookReply(event) :
        view === "replay" ? replay(records, index.models, request, inspected) :
        evidence(event, openQuestions, annotate, openRule))
    }
    const timeline = el("nav", "tr-events")
    timeline.setAttribute("aria-label", "Session events")
    for (const [i, e] of records.entries()) {
      timeline.append(button([el("div", "", code(i + 1), " ", eventTitle(e)),
        muted(format(e.guidance) + " chars · " + format(Math.round(e.ms)) + " ms")],
      () => jump(e.id, node), "tr-event", selected === i))
    }
    const picker = choice("Jump to an event", records.map((e, i) =>
      [i, (i + 1) + " · " + eventTitle(e) + " · " + e.title.slice(0, 55)]), selected, i => jump(records[i].id, node))
    const line = pair(button([icon("back"), "All sessions"], () => switchTab("sessions"), "tr-link"),
      muted(hosts[event.host] + " · ", code(event.session.slice(0, 12))), picker)
    holder.append(line, timeline, pair(heading(eventTitle(event)), muted(stamp(event.at, true)), annotate()), editor, eventSummary(event))
    if (annotations.length) holder.append(expand(count(annotations.length, "annotation"), () =>
      noteList(annotations, records, jump, remove, download)))
    holder.append(tabHolder, content)
    show(view)
    requestAnimationFrame(() => {
      const active = timeline.children[selected]
      timeline.scrollLeft = active.offsetLeft - timeline.offsetLeft - Math.max(0, (timeline.clientWidth - active.clientWidth) / 2)
    })
    return holder
  }
  function render() {
    notice.replaceChildren()
    const banner = pair(el("div", "", el("h1", "", "Decision traces"),
      muted("This checkout · " + count(index.events.length, "retained event") + " · " + count(index.days, "day") + " retention")),
    row(status(index.enabled ? "Capture on" : "Capture off", index.enabled ? "green" : ""),
      button([icon("settings"), "Capture settings"], () => { prefs = !prefs; render() }, "tr-btn", prefs)))
    const bar = tabs([["sessions", "Sessions"], ["life", "Rule lifecycle"], ["burden", "Rule spam"],
      ["notes", "Annotations (" + index.annotations.length + ")"]], tab, switchTab, "Trace views")
    const head = button([icon("back"), "Project impact"], back, "tr-link")
    const page = el("div", "tr-detail")
    container.replaceChildren(head, banner, notice, ...(prefs ? [settings(index, save)] : []), bar, page)
    if (tab === "sessions" && records?.length) page.append(selectedSession())
    else if (tab === "sessions") {
      if (!index.events.length && !filter) {
        page.append(empty(heading("No events captured yet"), el("p", "",
          index.enabled ? "Run a task in this checkout with installed hooks, then refresh to see the decisions." :
          "Enable capture to follow future requests, matches and hook responses. Past decisions can’t be recovered from impact counts."),
        !index.enabled && !prefs ? button("Configure capture", () => { prefs = true; render() }, "tr-action") : ""))
      } else page.append(sessionList(index, filter, jump, () => { filter = null; render() }, openRule))
    } else if (tab === "life") page.append(lifecycle(index, target, jump))
    else if (tab === "notes") page.append(noteList(index.annotations, index.events, jump, remove, download))
    else page.append(burden(index, jump, openRule))
    container.append(muted("Capture covers retained hook and helper decisions. Estimates use reported input tokens, including $0.10 per million for Gemini Decision 2. A dash means unavailable. Agent usage and account billing are separate."))
  }
  async function refresh() {
    const token = ++generation
    const active = records?.[selected]?.id
    try {
      const fresh = await request("/traces")
      if (token !== generation) return
      index = fresh
      records = null
      if (active && index.events.some(e => e.id === active)) return jump(active, node)
      render()
    } catch (error) {
      if (generation === token) fail(error)
    }
  }
  function close() {
    generation++
    container.replaceChildren()
    records = index = null
  }
  return {
    refresh, close,
    open(narrow) {
      close()
      filter = narrow
      prefs = false
      target = undefined
      tab = "sessions"
      container.replaceChildren(button([icon("back"), "Project impact"], back, "tr-link"), notice)
      notice.replaceChildren(muted("Reading traces…"))
      return refresh()
    }
  }
}
