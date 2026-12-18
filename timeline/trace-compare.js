// Compare candidate session decisions in memory. The rule editor never writes
// files, edits a trace, starts a hook, runs a selector or promotes a lesson.
import { el, format, icon } from "./dom.js"
import {
  button, choice, code, count, empty, expand, field, grouped, heading, hint, labels, listBox,
  muted, pair, panel, pre, row, statStrip, status, tabs
} from "./trace-dom.js"
import { graphView, inspector } from "./trace-inspector.js"
import { task } from "./trace-conversations.js"

// Compare definitions independently of the field order in rule frontmatter.
function definition(rule) {
  return JSON.stringify([rule.id, rule.project, rule.match, rule.body, rule.criteria?.true,
    rule.criteria?.false, rule.parents, rule.conflicts, rule.evidence])
}

function ruleEditor(records, selected) {
  const rules = new Map()
  for (const record of records) for (const rule of record.rules ?? []) rules.set(rule.id, rule)
  const edits = new Map()
  const picker = choice("Rule to edit", [...rules.keys()].sort((a,b) =>
    Number(a.startsWith("@")) - Number(b.startsWith("@")) || a.localeCompare(b)).map(id => [id, id === "@project" ? "Project work" :
    rules.get(id).project ? rules.get(id).project + " · Selector" : id]), rules.has(selected) ? selected : null, draw)
  const editor = el("div", "tr-stack")
  const badge = muted()
  function draw() {
    const id = picker.value
    const original = rules.get(id)
    const rule = edits.get(id) ?? original
    const text = (value, rows) => Object.assign(el("textarea", ""), { value: value ?? "", rows })
    const match = text(rule.match, 3)
    const body = text(rule.body, 2)
    const yes = text(rule.criteria?.true ?? "", 2)
    const no = text(rule.criteria?.false ?? "", 2)
    const inheritsProject = original.project && original.parents?.includes("@project")
    const parents = text((rule.parents ?? []).filter(p => !inheritsProject || p !== "@project").join(", "), 1)
    const scope = muted()
    const conflicts = text((rule.conflicts ?? []).join(", "), 1)
    const evidence = text((rule.evidence ?? []).join(", "), 1)
    const list = node => node.value.split(",").map(v => v.trim()).filter(Boolean)
    const reset = button("Reset this rule", () => { edits.delete(id); draw() }, "tr-link")
    function update() {
      const candidate = { ...original, match: match.value, body: body.value }
      if (rule.criteria) candidate.criteria = { true: yes.value, false: no.value }
      for (const [key, node] of [["parents", parents], ["conflicts", conflicts], ["evidence", evidence]]) {
        const values = list(node)
        if (values.length || original[key]?.length === 0) candidate[key] = values
        else delete candidate[key]
      }
      if (rule.project) {
        if (!candidate.match.trim()) candidate.match = ""
        if (inheritsProject && !candidate.match && !candidate.parents?.length) candidate.parents = ["@project"]
        if (candidate.parents?.includes("@project")) {
          const project = edits.get("@project") ?? rules.get("@project")
          scope.textContent = !project ? "This conversation has no Project work condition." :
            candidate.match || candidate.parents.length > 1
            ? "Remove @project to use a custom condition or other parents."
            : "Inherits Project work. “" + project.match + "” Enter a condition or parent IDs to replace it for this selector."
        } else if (candidate.parents?.length) {
          scope.textContent = "Inherits any match from " + candidate.parents.join(", ") + ". A condition narrows those matches."
        } else if (inheritsProject) {
          scope.textContent = "This condition replaces Project work for this selector. Clear it to inherit Project work again."
        } else if (candidate.match) {
          scope.textContent = "With no parents, this condition applies to the current turn."
        } else {
          scope.textContent = original.match || original.parents?.length
            ? "Add a condition or a parent for this selector." : "This selector runs at the end of every turn."
        }
      }
      if (definition(original) === definition(candidate)) edits.delete(id)
      else edits.set(id, candidate)
      badge.textContent = edits.size ? count(edits.size, "edited rule") : ""
      reset.hidden = !edits.has(id)
    }
    editor.oninput = update
    editor.replaceChildren(field("Match condition", match))
    if (rule.project) {
      match.placeholder = "Leave blank to inherit the parent condition"
      editor.append(scope)
    }
    if (rule.criteria) editor.append(expand("Instruction and verdicts", () => el("div", "tr-stack",
      field("Instruction", body), field("Violation", yes), field("Compliance", no))))
    editor.append(expand(id === "@project" ? "Evidence" : "Hierarchy and evidence", () => {
      const fields = el("div", "tr-stack")
      if (id !== "@project") fields.append(field("Parent IDs · comma separated", parents))
      if (rule.project) fields.append(muted("Use one or more rule IDs. Leave the condition blank to inherit any matching parent."))
      if (!rule.project && id !== "@project") fields.append(field("Conflicting IDs · comma separated", conflicts))
      fields.append(field("Evidence · prompt, request, result, stop or leave blank for all", evidence))
      return fields
    }), pair(badge, reset))
    update()
  }
  draw()
  function select(id) {
    if (!rules.has(id) || picker.value === id) return
    picker.value = id
    draw()
  }
  return { rules, edits, select, view: el("div", "tr-stack", field("Rule", picker), editor) }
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
    if (d.project) {
      const reach = value => value === true ? "Selected" : value === false ? "Skipped" : "Uncertain"
      if (before?.applicable !== d.applicable) content.append(row(code(d.project), "Selector",
        reach(before?.applicable), "→", reach(d.applicable)))
      continue
    }
    if (before?.verdict !== d.verdict || !!before?.resolves !== !!d.resolves) content.append(row(code(d.id),
      (before?.verdict ?? "No check") + (before?.resolves ? " · resolved" : ""), "→", d.verdict + (d.resolves ? " · resolved" : "")))
  }
  function response(title, result) {
    return el("div", "tr-stack", heading(title), muted("Guidance"), pre(result.guidance || "None"),
      muted("Intervention"), pre(result.block || "None"),
      expand("All decisions", () => pre(result.decisions)))
  }
  const both = () => el("div", "tr-split", response("Recorded", original), response("Candidate", candidate))
  content.append(original.guidance !== candidate.guidance || original.block !== candidate.block
    ? both() : expand("Responses and decisions", both))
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
        inspector(asks(e), undefined, [b, q], e.rules))
      detail.scrollIntoView({block:"nearest"})
    }
    const graph = graphView({event, node, prior:series.slice(0, index),
      onSelect(id) { node = id; detail.replaceChildren() },
      openQuestions: (b,q) => inspect(event,b,q),
      jump(id, rule, question) {
        const previous = series.find(e => e.id === id)
        const [b, q] = question.split(".").map(n => Number(n) - 1)
        if (previous && asks(previous)[b]?.questions[q]) return inspect(previous, b, q)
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
  const events = result.events.map((item, i) => ({ ...item, number: i + 1 }))
  const changed = events.filter(item => item.changed)
  const unknown = events.filter(item => item.changed === undefined)
  const same = events.filter(item => item.changed === false)
  const edits = new Map(payload.edits.map(rule => [rule.id, rule]))
  const candidates = events.map(item => {
    const record = byId.get(item.id)
    return { ...item.candidate, replay:true, kind:record.kind, id:item.id, at:record.at, graph:item.graph, versions:item.versions,
      rules:record.rules?.map(rule => edits.get(rule.id) ?? rule), thresholds:result.thresholds,
      steps:item.asks.map(batch => ({ ...batch, kind:"model" })) }
  })
  function itemCard(item) {
    const record = byId.get(item.id)
    const title = item.number + " · " + (labels[record?.kind] || record?.kind || "Event")
    const headingNode = heading(title)
    const box = el("div", "tr-stack", muted(record?.title ?? "No retained preview"), ...item.notes.map(text => hint(text)))
    if (item.candidate) {
      box.append(diff(item.original, item.candidate))
      if (item.graph) box.append(expand("Compare matching graphs", () =>
        paths(records, candidates, item.number - 1, payload.edits[0]?.id)))
      const rules = candidates[item.number - 1].rules
      if (item.asks.length) box.append(expand("Candidate questions", () => inspector(item.asks, undefined, undefined, rules)))
      if (item.models.length) box.append(expand("Live requests", () => inspector(item.models, undefined, undefined, rules)))
    }
    return item.changed ? panel(headingNode, box) : expand(headingNode, () => box)
  }
  const view = el("div", "tr-stack", heading(changed.length ? count(changed.length, "event") + " changed" :
    same.length ? "No changes in comparable events" : "No comparable events"))
  if (result.missing) view.append(hint(result.mode === "offline"
    ? "Some questions have no matching recorded answer. Fresh decisions require your confirmation."
    : "Some answers were unavailable. Affected events are inconclusive."))
  if (changed.length) view.append(listBox(changed, itemCard))
  if (unknown.length) view.append(expand("Unavailable comparisons (" + unknown.length + ")", () => listBox(unknown, itemCard)))
  if (same.length) view.append(expand("Unchanged events (" + same.length + ")", () => listBox(same, itemCard)))
  view.append(expand("Settings and usage", () => panel(heading(result.model),
    statStrip([[result.questions, "questions"], [result.missing, "missing answers"], [result.requests, "requests"],
      [result.inputTokens, result.unmetered ? "known input tokens" : "input tokens"], [format(result.ms), "ms"]]),
    pre(payload))))
  return view
}

function anotherConversation(summaries, payload, request, rules) {
  if (payload.mode !== "offline") return ""
  const groups = grouped(summaries.filter(e => e.host !== "helper" && e.session !== payload.session), e => e.session)
  const eligible = [...groups.values()].filter(group =>
    group.some(e => e.sessionRules?.length || e.artifactRules?.length) &&
    payload.edits.every(rule => group.some(e => Object.hasOwn(e.versions ?? {}, rule.id) ||
      (rule.project ? e.artifactRules?.includes(rule.project) : e.sessionRules?.includes(rule.id)))))
  if (!eligible.length) return ""
  return expand("Check another conversation", () => {
    const output = el("div", "tr-stack")
    const run = button("Compare offline", compare)
    run.disabled = true
    const titles = grouped(eligible, task)
    const options = eligible.sort((a,b) => b.at(-1).at - a.at(-1).at).map(group => {
      const title = task(group)
      const when = titles.get(title).length > 1 ? " · " + new Date(group.at(-1).at).toLocaleString() : ""
      return [group[0].session, title + when]
    })
    const picker = choice("Another conversation", [["", "Choose a conversation"], ...options], "", session => {
      run.disabled = !session
      output.replaceChildren()
    })
    async function compare() {
      const session = picker.value
      if (!session) return
      run.disabled = picker.disabled = true
      output.replaceChildren(muted("Comparing decisions…"))
      try {
        const eventIds = groups.get(session).map(e => e.id)
        const { events } = await request("/traces?session=" + encodeURIComponent(session))
        const records = events.filter(e => e.host !== "helper")
        if (records.length !== eventIds.length || records.some((e,i) => e.id !== eventIds[i] || e.session !== session))
          throw Error("This conversation changed. Refresh and review it before replay.")
        // Replay replaces the entire definition at every occurrence. Even an
        // older revision in the target must match the editor's starting point.
        for (const edit of payload.edits) {
          const original = definition(rules.get(edit.id))
          let assessed = false
          for (const record of records) {
            const rule = record.rules?.find(rule => rule.id === edit.id)
            if (!rule) continue
            if (definition(rule) !== original)
              throw Error("This conversation uses a different version of “" + (edit.project || edit.id) +
                "”. Open it and edit that version directly.")
            if (record.event && record.decisions) assessed = true
          }
          if (!assessed) throw Error("This conversation lacks an assessment for an edited rule.")
        }
        const next = { ...payload, session, eventIds, mode: "offline" }
        const result = await request("/traces", next)
        output.replaceChildren(comparison(result, records, next))
      } catch (error) {
        output.replaceChildren(hint(error.message))
      } finally {
        run.disabled = picker.disabled = false
      }
    }
    return panel(muted("Reuse the last comparison’s edits and settings with recorded answers only."), picker, run, output)
  })
}

// Keep edits and the last comparison available when inspecting other events.
// A refresh or a different session gives the viewer a new records array.
const panels = new WeakMap()
export function replay(records, models, request, selected, summaries = []) {
  if (panels.has(records)) return panels.get(records)(selected)
  const snapshot = records
  records = records.filter(e => e.host !== "helper")
  if (!records.some(e => e.event && e.rules?.length && e.decisions))
    return empty("Replay needs a captured session with rules and at least one matching assessment.")
  const mode = choice("Scoring", [["offline", "Use recorded answers"], ["live", "Request fresh decisions"]])
  const traversal = choice("Traversal", [["incremental", "Incremental"], ["full", "Full traversal"]])
  const threshold = () => Object.assign(el("input", ""), { type: "number", value: "0.8", min: "0.500001", max: "1", step: "any", required: true })
  const match = threshold(), verdict = threshold()
  const choices = ["configured", "primary", "secondary"].filter(k => models?.[k]).map(k => [k, k + " · " + models[k]])
  const model = choice("Model", choices)
  const version = Object.assign(el("input", ""), { placeholder: "Use configured version", maxLength: 128,
    pattern: "[A-Za-z0-9][A-Za-z0-9_.\\-]{0,127}" })
  const consent = Object.assign(el("input", ""), { type: "checkbox" })
  const rate = muted("Gemini Decision 2 estimate assumes $0.10 per million input tokens. Your rate may vary.")
  const live = el("div", "tr-stack",
    choices.length ? field("Decision model", model) : hint(models?.unavailable ?? "No decision model configured."),
    field("Version override · HTTP endpoints only", version),
    hint("Your decision model provider may charge for this run. Replay allows up to 512 planned requests or two minutes. The exact cost is unknown in advance."),
    rate,
    el("label", "tr-checkbox", consent, "Send session evidence and rules from these " + count(records.length, "recorded event") +
      " to the selected model for fresh decisions. They can include private prompts and replies."))
  const run = button([icon("compare"), "Compare decisions"], compare, "tr-action")
  const { rules, edits, view, select } = ruleEditor(records, selected)
  const advanced = el("details", "tr-more", el("summary", "", icon("right"), "Traversal and thresholds"),
    el("div", "tr-stack", field("Traversal", traversal),
      row(field("Match threshold", match), field("Verdict threshold", verdict)),
      muted("Higher thresholds require stronger evidence. The rejection threshold is one minus the selected value.")))
  const offline = muted("Edited questions may need fresh decisions. Offline replay marks missing answers as unavailable.")
  const settings = el("fieldset", "tr-stack", el("div", "tr-split", view,
    el("section", "tr-stack", field("Scoring", mode), offline, live, advanced, run)))
  const results = el("div", "tr-stack")
  results.setAttribute("aria-live", "polite")
  function reset(e) {
    live.hidden = mode.value !== "live"
    offline.hidden = !live.hidden
    if (e?.target !== consent) consent.checked = false
    version.disabled = live.hidden || model.value === "configured" && !!models?.secondary
    const target = (!version.disabled && version.value.trim()) || models?.[model.value] || ""
    rate.hidden = !target.split("+").includes("gemini-decision-2")
    run.disabled = !live.hidden && (!consent.checked || !model.value)
    run.lastChild.textContent = live.hidden ? "Compare offline" : "Send and compare"
  }
  settings.oninput = settings.onchange = reset
  settings.onclick = e => {
    if (e.target.closest(".tr-link")) reset()
  }
  reset()
  async function compare() {
    if (![match, verdict].every(item => item.checkValidity())) advanced.open = true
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
    results.replaceChildren(muted("Comparing decisions…"))
    try {
      const result = await request("/traces", payload)
      results.replaceChildren(heading("Last comparison"), comparison(result, records, payload),
        anotherConversation(summaries, payload, request, rules))
    } catch (error) {
      results.replaceChildren(hint(error.message))
    } finally {
      settings.disabled = false
      reset()
      if (results.isConnected) results.scrollIntoView({ block: "nearest" })
    }
  }
  const page = el("div", "tr-stack", panel(settings,
    expand("How replay works", () => muted("Replay applies each edited rule to all its appearances in this conversation, starting from its latest recorded definition. Agent actions and replies stay fixed. Replay shows which selectors would run without executing tools, saving rules or updating impact counts."))), results)
  panels.set(snapshot, id => {
    reset()
    select(id)
    return page
  })
  return page
}
