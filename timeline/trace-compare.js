// Compare candidate session decisions in memory. The rule editor never writes
// files, edits a trace, starts a hook, runs a selector or promotes a lesson.
import { el, format, icon } from "./dom.js"
import {
  button, choice, code, count, empty, expand, field, heading, hint, labels, listBox,
  muted, pair, panel, pre, row, statStrip, status, tabs
} from "./trace-dom.js"
import { graphView, inspector } from "./trace-inspector.js"

function ruleEditor(records, selected) {
  const rules = new Map()
  for (const record of records) for (const rule of record.rules ?? []) rules.set(rule.id, rule)
  const edits = new Map()
  const picker = choice("Rule to edit", [...rules.keys()].sort(), rules.has(selected) ? selected : null, draw)
  const editor = el("div", "tr-stack")
  const badge = muted()
  function draw() {
    const id = picker.value
    const original = rules.get(id)
    const rule = edits.get(id) ?? original
    const text = (value, rows) => Object.assign(el("textarea", ""), { value, rows })
    const match = text(rule.match, 3)
    const body = text(rule.body, 2)
    const yes = text(rule.criteria?.true ?? "", 2)
    const no = text(rule.criteria?.false ?? "", 2)
    const parents = text((rule.parents ?? []).join(", "), 1)
    const conflicts = text((rule.conflicts ?? []).join(", "), 1)
    const evidence = text((rule.evidence ?? []).join(", "), 1)
    const list = node => node.value.split(",").map(v => v.trim()).filter(Boolean)
    function update() {
      const candidate = { ...original, match: match.value, body: body.value }
      if (rule.criteria) candidate.criteria = { true: yes.value, false: no.value }
      for (const [key, node] of [["parents", parents], ["conflicts", conflicts], ["evidence", evidence]]) {
        const values = list(node)
        if (values.length || original[key]?.length === 0) candidate[key] = values
        else delete candidate[key]
      }
      if (JSON.stringify(original) === JSON.stringify(candidate)) edits.delete(id)
      else edits.set(id, candidate)
      badge.textContent = count(edits.size, "edited rule")
    }
    editor.oninput = update
    editor.replaceChildren(field("Match condition", match), field("Parent IDs · comma separated", parents))
    if (rule.criteria) editor.append(field("Instruction", body), field("Violation", yes), field("Compliance", no))
    editor.append(field("Conflicting IDs · comma separated", conflicts),
      field("Evidence · prompt, request, result, stop or leave blank for all", evidence),
      pair(badge, button("Reset this rule", () => { edits.delete(id); draw() }, "tr-link")))
    update()
  }
  draw()
  function select(id) {
    if (!rules.has(id) || picker.value === id) return
    picker.value = id
    draw()
  }
  return { edits, select, view: el("div", "tr-stack", field("Rule", picker),
    muted("Changes use the latest retained definition and replace this rule wherever it appears in the captured session."), editor) }
}

function diff(original, candidate) {
  const content = el("div", "tr-stack")
  for (const [key, title] of [["matched", "Applicable"], ["sent", "Disclosed"]]) {
    const additions = candidate[key].filter(id => !original[key].includes(id))
    const removals = original[key].filter(id => !candidate[key].includes(id))
    if (additions.length || removals.length) content.append(row(muted(title),
      ...additions.map(id => status("+ " + id, "green")), ...removals.map(id => status("− " + id, "accent"))))
  }
  const changed = new Map(original.decisions.map(d => [d.id, d]))
  for (const d of candidate.decisions) {
    const before = changed.get(d.id)
    if (before?.verdict !== d.verdict || !!before?.resolves !== !!d.resolves) content.append(row(code(d.id),
      (before?.verdict ?? "No check") + (before?.resolves ? " · resolved" : ""), "→", d.verdict + (d.resolves ? " · resolved" : "")))
  }
  function response(title, result) {
    return el("div", "tr-stack", heading(title), muted("Guidance"), pre(result.guidance || "None"),
      muted("Intervention"), pre(result.block || "None"),
      expand("All decisions", () => pre(result.decisions)))
  }
  content.append(el("div", "tr-split", response("Recorded", original), response("Candidate", candidate)))
  return content
}

// Compare both paths at the same event. Keep the selected rule when
// switching sides, including children whose parents have changed.
function paths(records, candidates, index, selected) {
  const root = el("div", "tr-stack")
  let node = selected
  function show(side) {
    const series = side === "candidate" ? candidates : records
    const event = series[index]
    const detail = el("div", "")
    const asks = e => e.steps.filter(s => s.kind === "model")
    function inspect(e, b, q) {
      detail.replaceChildren(heading("Event " + (series.indexOf(e) + 1) + " · " + side),
        inspector(asks(e), undefined, [b, q]))
      detail.scrollIntoView({block:"nearest"})
    }
    const graph = graphView({event, node, prior:series.slice(0, index),
      onSelect(id) { node = id; detail.replaceChildren() },
      openQuestions: (b,q) => inspect(event,b,q),
      jump(id,rule) {
        const previous = series.find(e => e.id === id)
        for (const [b, batch] of asks(previous).entries()) {
          if (batch.source !== "session") continue
          const q = batch.questions.findIndex(item => item.instructions.startsWith("Match [" + rule + "]"))
          if (q >= 0) return inspect(previous,b,q)
        }
        detail.replaceChildren(hint("Original question unavailable."))
      }})
    root.replaceChildren(tabs([["recorded","Recorded"], ["candidate","Candidate"]], side, show,
      "Matching graph comparison"), graph, detail)
  }
  show("candidate")
  return root
}

function comparison(result, records, payload) {
  const byId = new Map(records.map(e => [e.id, e]))
  const changed = result.events.filter(e => e.changed).length
  const unknown = result.events.filter(e => e.changed === undefined).length
  const totals = panel(pair(heading(result.model), status(result.mode === "offline" ? "Offline" : "Fresh scores")),
    statStrip([[changed, "changed"], [result.events.length - changed - unknown, "unchanged"], [unknown, "unavailable"],
      [result.questions, "questions"], [result.missing, "missing answers"], [result.requests, "requests"],
      [result.inputTokens, result.unmetered ? "known input tokens" : "input tokens"], [format(result.ms), "ms"]]),
    muted(payload.traversal + " · Match " + payload.match + " · Verdict " + payload.verdict +
      " · " + count(payload.edits.length, "edited rule")),
    expand("Settings for this run", () => pre(payload)))
  if (result.missing) totals.append(hint("Missing answers make dependent comparisons inconclusive. A missing decision never counts as an improvement."))
  const events = result.events.map((item, i) => ({ ...item, number: i + 1 }))
  const edits = new Map(payload.edits.map(rule => [rule.id, rule]))
  const candidates = events.map(item => {
    const record = byId.get(item.id)
    return { ...item.candidate, id:item.id, at:record.at, graph:item.graph, versions:item.versions,
      rules:record.rules?.map(rule => edits.get(rule.id) ?? rule), thresholds:result.thresholds,
      steps:item.asks.map(batch => ({ ...batch, kind:"model" })) }
  })
  function itemCard(item) {
    const record = byId.get(item.id)
    const title = item.number + " · " + (labels[record?.kind] || record?.kind || "Event")
    const tag = item.changed === undefined ? "Unavailable" : item.changed ? "Changed" : "Unchanged"
    const headingNode = pair(heading(title), status(tag, item.changed ? "accent" : ""))
    const box = el("div", "tr-stack", muted(record?.title ?? "No retained preview"), ...item.notes.map(text => hint(text)))
    if (item.candidate) {
      box.append(diff(item.original, item.candidate))
      if (item.graph) box.append(expand("Compare matching graphs", () =>
        paths(records, candidates, item.number - 1, payload.edits[0]?.id)))
      if (item.asks.length) box.append(expand("Candidate questions", () => inspector(item.asks)))
      if (item.models.length) box.append(expand("Live requests", () => inspector(item.models)))
    }
    return expand(headingNode, () => box)
  }
  return el("div", "tr-stack", totals, listBox(events, itemCard, "No comparable events."))
}

// Keep edits and the last comparison available when inspecting other events.
// A refresh or a different session gives the viewer a new records array.
const panels = new WeakMap()
export function replay(records, models, request, selected) {
  if (panels.has(records)) return panels.get(records)(selected)
  const snapshot = records
  records = records.filter(e => e.host !== "helper")
  if (!records.some(e => e.event && e.rules?.length && e.decisions))
    return empty("Replay needs a captured session with rules and at least one matching assessment.")
  const mode = choice("Scoring", [["offline", "Recorded answers · offline"], ["live", "Request fresh decisions"]])
  const traversal = choice("Traversal", [["incremental", "Incremental"], ["full", "Full traversal"]])
  const threshold = () => Object.assign(el("input", ""), { type: "number", value: "0.8", min: "0.500001", max: "1", step: "any", required: true })
  const match = threshold(), verdict = threshold()
  const choices = ["configured", "primary", "secondary"].filter(k => models?.[k]).map(k => [k, k + " · " + models[k]])
  const model = choice("Model", choices)
  const version = Object.assign(el("input", ""), { placeholder: "Use configured version", maxLength: 128,
    pattern: "[A-Za-z0-9][A-Za-z0-9_.\\-]{0,127}" })
  const consent = Object.assign(el("input", ""), { type: "checkbox" })
  const live = el("div", "tr-stack",
    choices.length ? field("Decision model", model) : hint(models?.unavailable ?? "No decision model configured."),
    field("Version override · HTTP endpoints only", version),
    muted("Replays the entire captured session against the selected provider. Up to 512 planned requests or two minutes. Provider usage may incur charges."),
    el("label", "tr-checkbox", consent, "Send session evidence and rules from these " + count(records.length, "recorded event") +
      " to the selected model for fresh decisions. They can include private prompts and replies."))
  const run = button([icon("compare"), "Compare decisions"], compare, "tr-action")
  const { edits, view, select } = ruleEditor(records, selected)
  const settings = el("fieldset", "tr-stack", el("div", "tr-split",
    el("section", "tr-stack", heading("Replay settings"), field("Scoring", mode), field("Traversal", traversal),
      row(field("Match threshold", match), field("Verdict threshold", verdict)),
      muted("Higher thresholds require stronger evidence. The rejection threshold is one minus the selected value."), live),
    el("section", "tr-stack", heading("Candidate rules"), view)), run)
  const results = el("div", "tr-stack")
  results.setAttribute("aria-live", "polite")
  let last
  function display() {
    results.replaceChildren(heading("Last comparison"), comparison(last.result, records, last.payload))
  }
  function reset(e) {
    live.hidden = mode.value !== "live"
    if (e?.target !== consent) consent.checked = false
    version.disabled = live.hidden || model.value === "configured" && !!models?.secondary
    run.disabled = !live.hidden && (!consent.checked || !model.value)
    run.lastChild.textContent = live.hidden ? "Compare offline" : "Send and compare"
  }
  settings.oninput = settings.onchange = reset
  settings.onclick = e => {
    if (e.target.closest(".tr-link")) reset()
  }
  reset()
  async function compare() {
    if (![match, verdict, version].every(item => item.reportValidity())) return
    const payload = { action: "replay", session: records[0].session, eventIds: records.map(e => e.id), mode: mode.value,
      traversal: traversal.value, match: match.valueAsNumber, verdict: verdict.valueAsNumber, edits: [...edits.values()] }
    if (mode.value === "live") {
      if (!consent.checked) return
      payload.consent = true
      payload.model = model.value
      if (!version.disabled && version.value.trim()) payload.version = version.value.trim()
    }
    settings.disabled = true
    last = undefined
    results.replaceChildren(muted("Comparing decisions…"))
    try {
      const result = await request("/traces", payload)
      last = { result, payload }
      display()
    } catch (error) {
      results.replaceChildren(hint(error.message))
    } finally {
      settings.disabled = false
      reset()
      if (results.isConnected) results.scrollIntoView({ block: "nearest" })
    }
  }
  const page = el("div", "tr-stack", heading("Replay session"),
    muted("Compare session rules on the same observed events. Replay never executes tools, changes rules, or updates impact counts. It cannot predict how the agent would respond to different guidance."),
    hint("Offline replay uses matching recorded questions only. Changed wording or inputs can require fresh decisions."), settings, results)
  panels.set(snapshot, id => {
    reset()
    select(id)
    if (last) display()
    return page
  })
  return page
}
