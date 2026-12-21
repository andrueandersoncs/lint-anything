// Compare candidate session decisions in memory. The rule editor never writes
// files, edits a trace, starts a hook, runs a selector or promotes a lesson.
import { el, format, icon } from "./dom.js"
import {
  button, choice, code, count, empty, expand, field, grouped, heading, hint, labels, listBox,
  muted, pair, panel, pre, row, statStrip, status, tabs
} from "./trace-dom.js"
import { graphView, inspector } from "./trace-inspector.js"
import { task } from "./trace-conversations.js"
import { proposedGraph, projectBatch, evaluateLabels } from "./trace-experiment.js"

// Compare definitions independently of the field order in rule frontmatter.
function definition(rule) {
  return JSON.stringify([rule.id, rule.project, rule.match, rule.body, rule.criteria?.true,
    rule.criteria?.false, rule.parents, rule.conflicts, rule.evidence, rule.matchWindow, rule.context, rule.checkEvidence, rule.checkTools, rule.when, rule.enforce])
}

function ruleEditor(records, selected) {
  const rules = new Map()
  const policies = new Map()
  for (const record of records) for (const rule of record.rules ?? []) rules.set(rule.id, rule)
  for (const record of records) for (const d of record.decisions ?? []) {
    if (!d.project) continue
    const batch = projectBatch(record, d.project)
    if (batch) policies.set(d.project, { project: d.project, body:batch.state, criteria:batch.questions[0].criteria })
  }
  const edits = new Map()
  const projects = new Map()
  const routes = new Map()
  // Keep unfinished JSON across rule changes. Only parsed edits enter replay.
  const unfinished = new Map()
  const picker = choice("Rule to edit", [...rules.keys()].sort((a,b) =>
    Number(a.startsWith("@")) - Number(b.startsWith("@")) || a.localeCompare(b)).map(id => [id, id === "@project" ? "Project work" :
    rules.get(id).project ? rules.get(id).project + " · Selector" : id]), rules.has(selected) ? selected : null, draw)
  const editor = el("div", "tr-stack")
  const badge = muted()
  function draw() {
    const id = picker.value
    const original = rules.get(id) ?? routes.get(id)
    const rule = edits.get(id) ?? original
    const policy = policies.get(rule.project)
    const instruction = projects.get(rule.project) ?? policy ?? rule
    const text = (value, rows) => Object.assign(el("textarea", ""), { value: value ?? "", rows })
    const match = text(rule.match, 3)
    const body = text(instruction.body, 2)
    const yes = text(instruction.criteria?.true, 2)
    const no = text(instruction.criteria?.false, 2)
    const guard = unfinished.get(id + ":enforce") ?? text(JSON.stringify(rule.enforce, null, 2), 5)
    const entry = unfinished.get(id + ":when") ?? text(JSON.stringify(rule.when, null, 2), 4)
    const context = unfinished.get(id + ":context") ?? text(JSON.stringify(rule.context, null, 2), 4)
    const canGate = !rule.project && id !== "@project"
    const inheritsProject = original.project && original.parents?.includes("@project")
    const parents = text((rule.parents ?? []).filter(p => !inheritsProject || p !== "@project").join(", "), 1)
    const scope = muted()
    const conflicts = text((rule.conflicts ?? []).join(", "), 1)
    const evidence = text((rule.evidence ?? []).join(", "), 1)
    const checkEvidence = text((rule.checkEvidence ?? []).join(", "), 1)
    const checkTools = text((rule.checkTools ?? []).join(", "), 1)
    const turn = Object.assign(el("input",""), {type:"checkbox", checked:rule.matchWindow === "turn"})
    const list = node => node.value.split(",").map(v => v.trim()).filter(Boolean)
    const reset = button("Reset this rule", () => {
      edits.delete(id)
      projects.delete(rule.project)
      unfinished.delete(id + ":context")
      unfinished.delete(id + ":when")
      unfinished.delete(id + ":enforce")
      draw()
    }, "tr-link")
    function update() {
      const candidate = { ...original, match: match.value }
      function readCondition(key, node) {
        const fieldId = id + ":" + key
        try {
          if (node.value.trim()) {
            const value = JSON.parse(node.value)
            if (!value || typeof value !== "object" || Array.isArray(value)) throw Error()
            candidate[key] = value
          } else delete candidate[key]
          unfinished.delete(fieldId)
          node.setCustomValidity("")
        } catch {
          unfinished.set(fieldId, node)
          node.setCustomValidity("Enter a JSON object for this condition or leave it blank.")
        }
      }
      if (canGate) {
        readCondition("when", entry)
        readCondition("context", context)
        if (turn.checked) candidate.matchWindow = "turn"
        else delete candidate.matchWindow
      }
      if (rule.criteria) readCondition("enforce", guard)
      if (policy || rule.criteria) {
        const target = policy ? { project:rule.project } : candidate
        target.body = body.value
        target.criteria = { true: yes.value, false: no.value }
        if (policy) {
          if (definition(policy) === definition(target)) projects.delete(rule.project)
          else projects.set(rule.project, target)
        }
      }
      for (const [key, node] of [["parents", parents], ["conflicts", conflicts], ["evidence", evidence], ["checkEvidence",checkEvidence], ["checkTools",checkTools]]) {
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
      if (routes.has(id)) routes.set(id, candidate)
      else if (definition(original) === definition(candidate)) edits.delete(id)
      else edits.set(id, candidate)
      const changed = new Set([...edits.keys(), ...routes.keys(), ...[...unfinished.keys()].map(k => k.split(":")[0]),
        ...[...rules.values()].filter(r => projects.has(r.project)).map(r => r.id)])
      badge.textContent = changed.size ? count(changed.size, "edited rule") : ""
      reset.hidden = routes.has(id) || !changed.has(id)
    }
    editor.oninput = update
    editor.replaceChildren(field("Match condition", match))
    if (canGate) {
      entry.className = "tr-guard"
      entry.spellcheck = false
      entry.placeholder = '{"signal":"practice-ready"}'
      const block = el("details", "tr-more", el("summary", "", icon("right"), "Branch entry"),
        field("Required before matching this path · optional JSON", entry))
      block.open = !!rule.when || !!entry.value
      editor.append(block)
    }
    if (rule.project) {
      match.placeholder = "Leave blank to inherit the parent condition"
      editor.append(scope)
    }
    if (rule.project && !policy) editor.append(muted("No item questions were retained for editing this check’s verdicts."))
    if (policy || rule.criteria) {
      const fields = el("div", "tr-stack", field("Instruction", body))
      if (rule.criteria) {
        guard.className = "tr-guard"
        guard.spellcheck = false
        guard.placeholder = '{"all":[{"event":"request"},{"tool":"Bash"}]}'
        fields.append(field("Enforcement condition · optional JSON", guard),
          muted("Leave blank for the default checks. Guidance still follows the match condition."))
      }
      fields.append(field("Violation", yes), field("Compliance", no))
      editor.append(el("details", "tr-more", el("summary", "", icon("right"), "Instruction and verdicts"), fields))
    }
    editor.append(expand(id === "@project" ? "Evidence" : "Hierarchy and evidence", () => {
      const fields = el("div", "tr-stack")
      if (id !== "@project") fields.append(field("Parent IDs · comma separated", parents))
      if (rule.project) fields.append(muted("Use one or more rule IDs. Leave the condition blank to inherit any matching parent."))
      if (rule.criteria) fields.append(field("Conflicting IDs · comma separated", conflicts))
      fields.append(field("Matching evidence · prompt, request, result, stop or leave blank for all", evidence))
      if (canGate) fields.append(field("Match only the current turn", turn),
        field("Context across events · optional JSON", context))
      if (rule.criteria) fields.append(field("Verdict evidence · request, result, stop or leave blank for all", checkEvidence))
      if (rule.criteria) fields.append(field("Verdict tools · exact names, comma separated or blank for all", checkTools))
      if (id !== "@project") fields.append(expand("Insert a parent condition", () => {
        const name = Object.assign(el("input", ""), { placeholder:"investigation", maxLength:80 })
        const condition = text("", 2)
        const error = muted()
        return el("div","tr-stack", field("New parent ID",name), field("Condition",condition),
          button("Insert above " + (rule.project ?? id), () => {
            const key = name.value.trim()
            if (!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(key) || rules.has(key) || routes.has(key) || !condition.value.trim()) {
              error.textContent = "Enter an unused lowercase ID and a condition."
              return
            }
            const parent = { id:key, body:"", match:condition.value }
            if (list(parents).length) parent.parents = list(parents)
            routes.set(key, parent)
            picker.append(Object.assign(el("option","",key + " · New parent"), { value:key }))
            parents.value = key
            update()
            draw()
          }, "tr-link"), error)
      }))
      return fields
    }), pair(badge, reset))
    if (routes.has(id)) editor.append(button("Remove this parent", () => {
      routes.delete(id)
      picker.selectedOptions[0].remove()
      for (const [key,child] of [...edits, ...routes]) {
        if (!child.parents?.includes(id)) continue
        const next = { ...child, parents:[...new Set(child.parents.flatMap(p => p === id ? list(parents) : [p]))] }
        if (!next.parents.length) {
          if (child.project && !child.match && rules.get(key)?.parents?.includes("@project")) next.parents = ["@project"]
          else delete next.parents
        }
        if (routes.has(key)) routes.set(key, next)
        else if (definition(next) === definition(rules.get(key))) edits.delete(key)
        else edits.set(key,next)
      }
      draw()
    }, "tr-link"))
    update()
  }
  draw()
  function select(id) {
    if (!rules.has(id) || picker.value === id) return
    picker.value = id
    draw()
  }
  function valid() {
    if (!unfinished.size) return true
    const [key, guard] = unfinished.entries().next().value
    select(key.split(":")[0])
    guard.closest("details").open = true
    return guard.reportValidity()
  }
  return { rules, edits, routes, policies, projects, select, valid, view: el("div", "tr-stack", field("Rule", picker), editor) }
}

function diff(original, candidate, incomplete) {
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
      if (candidate.unknownProjects?.includes(d.project)) {
        content.append(row(code(d.project), "Verdict unavailable"))
        continue
      }
    }
    if (before?.verdict !== d.verdict || !!before?.resolves !== !!d.resolves) content.append(row(code(d.project ?? d.id),
      (before?.verdict ?? "No check") + (before?.resolves ? " · resolved" : ""), "→", d.verdict + (d.resolves ? " · resolved" : "")))
  }
  function response(title, result) {
    return el("div", "tr-stack", heading(title), muted("Rule guidance"), pre(result.guidance || "None"),
      muted("Intervention"), result.block ? pre(result.block) : "",
      result === candidate && incomplete ? hint(result.unknownProjects?.length ?
        "Unknown for " + result.unknownProjects.join(", ") : "Incomplete comparison") :
        result.block ? "" : pre("None"),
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

function comparison(result, records, payload, jump, secondary = false) {
  const byId = new Map(records.map(e => [e.id, e]))
  const events = result.events.map((item, i) => ({ ...item, number: i + 1 }))
  const changed = events.filter(item => item.changed)
  const unknown = events.filter(item => item.changed === undefined)
  const same = events.filter(item => item.changed === false)
  const edits = new Map(payload.edits.map(rule => [rule.id, rule]))
  const routes = new Map(payload.routes.map(rule => [rule.id, rule]))
  const candidates = events.map(item => {
    const record = byId.get(item.id)
    return { ...item.candidate, replay:true, kind:record.kind, id:item.id, at:record.at, graph:item.graph, versions:item.versions,
      rules:proposedGraph(record.rules ?? [], edits, routes), thresholds:result.thresholds,
      steps:[...item.asks.map(batch => ({ ...batch, kind:"model" })), ...item.artifacts] }
  })
  function itemCard(item) {
    const record = byId.get(item.id)
    const title = item.number + " · " + (labels[record?.kind] || record?.kind || "Event")
    const headingNode = heading(title)
    const box = el("div", "tr-stack", muted(record?.title ?? "No retained preview"), ...item.notes.map(text => hint(text)))
    if (jump) box.append(button("Inspect recorded decision", () => jump(item.id), "tr-link"))
    if (!item.candidate && item.original.block) box.append(heading("Recorded intervention"), pre(item.original.block))
    if (item.candidate) {
      box.append(diff(item.original, item.candidate, item.changed === undefined))
      if (item.itemChanges?.length) box.append(heading("Changed item verdicts"), listBox(item.itemChanges, change => {
        const where = change.path ? change.path + (change.lines ? " · " + change.lines.join("–") : "") : change.item
        return row(code(change.project), where, status(change.before), "→", status(change.after))
      }))
      if (item.graph) box.append(expand("Compare matching graphs", () =>
        paths(records, candidates, item.number - 1, payload.edits[0]?.id)))
      const rules = candidates[item.number - 1].rules
      if (item.asks.length) box.append(expand("Candidate questions", () => inspector(item.asks, undefined, undefined, rules)))
      if (item.models.length) box.append(expand("Live requests", () => inspector(item.models, undefined, undefined, rules)))
    }
    return item.changed ? panel(headingNode, box) : expand(headingNode, () => box)
  }
  const view = el("div", "tr-stack")
  if (result.full) view.append(pairedScores(result,records,payload,jump), heading("Recorded vs. replay with score reuse"))
  view.append(heading(changed.length ? count(changed.length, "event") + " changed" :
    same.length ? "No changes in comparable events" : "No comparable events"))
  const fallbacks = events.filter(item => item.fallback)
  if (fallbacks.length) view.append(hint("Score reuse was disabled for " + count(fallbacks.length,"event") + ". " +
    [...new Set(fallbacks.map(item => item.fallback))].join(" ")))
  if (result.missing) view.append(hint(result.mode === "offline"
    ? "Some questions have no matching recorded answer. Fresh decisions require your confirmation."
    : "Some answers were unavailable. Affected events are inconclusive."))
  if (changed.length) view.append(listBox(changed, itemCard))
  if (unknown.length) view.append(expand("Unavailable comparisons (" + unknown.length + ")", () => listBox(unknown, itemCard)))
  if (same.length) view.append(expand("Unchanged events (" + same.length + ")", () => listBox(same, itemCard)))
  if (!secondary) view.append(expand("Settings and usage", () => panel(heading(result.model),
    statStrip([[result.questions + (result.full?.questions ?? 0), "questions"],
      [result.missing + (result.full?.missing ?? 0), "missing answers"], [result.requests, "requests"],
      [result.inputTokens, result.unmetered ? "known input tokens" : "input tokens"], [format(result.ms), "ms"]]),
    pre(payload))))
  return view
}

function quality(labels) {
  if (!labels.length) return muted("To score correctness, annotate a rule decision with its expected verdict before comparing.")
  const paired = labels.filter(label => !label.conflict && label.recorded && label.proposed)
  const before = paired.filter(label => label.recorded === label.expected)
  const after = paired.filter(label => label.proposed === label.expected)
  const regressions = before.filter(label => label.proposed !== label.expected)
  const improvements = after.filter(label => label.recorded !== label.expected)
  const title = paired.length
    ? "Correct verdicts · " + before.length + " → " + after.length + " of " + count(paired.length, "reviewed decision")
    : "No comparable verdicts with a clear expectation"
  return el("div","tr-stack",heading(title),
    row(status(count(improvements.length,"improvement"),improvements.length ? "green" : ""),
      status(count(regressions.length,"regression"),regressions.length ? "accent" : ""),
      labels.length > paired.length ? muted(count(labels.length - paired.length,"excluded label")) : ""),
    expand("Review expected verdicts", () => listBox(labels,label => el("div","tr-stack",
      row(code(label.rule), muted((label.title ? label.title + " · " : "") + "Event " + label.event)),
      label.conflict ? hint("Conflicting expectations. Remove one to score this decision.") :
        row("Expected " + label.expected, status(label.recorded ?? "Unavailable"),"→",
          status(label.proposed ?? "Unavailable", !label.proposed ? "" : label.proposed === label.expected ? "green" : "accent"))))))
}

function pairedScores(result, records, payload, jump) {
  const total = key => result.pairs.filter(status => status === key).length
  const reused = result.events.reduce((n,event) => n + (event.graph?.filter(g => g.source === "reused").length ?? 0), 0)
  const panel = el("div","tr-stack", heading("With and without score reuse"),
    row(status(count(total("same"),"matching outcome")), status(count(total("different"),"difference"),total("different") ? "accent" : "")),
    muted("Replay reused " + count(reused,"match score") + " and asked " + count(result.questions,"question") +
      ". Without reuse, it asked " + count(result.full.questions,"question") +
      ". Both use the same answers for identical batches at each event."))
  if (total("unknown")) panel.append(muted(count(total("unknown"),"event") + " could not be compared."))
  if (total("fallback")) panel.append(hint("Excluded " + count(total("fallback"), "event") + " where score reuse was unavailable."))
  for (const [i, outcome] of result.pairs.entries()) {
    if (outcome !== "different") continue
    panel.append(expand("Event " + (i + 1) + " · Compare outcomes", () => el("div","tr-split",
      el("div","tr-stack",heading("With score reuse"),pre(result.events[i].candidate),pre(result.events[i].itemChanges ?? [])),
      el("div","tr-stack",heading("Without score reuse"),pre(result.full.events[i].candidate),pre(result.full.events[i].itemChanges ?? [])))))
  }
  panel.append(expand("Recorded vs. replay without score reuse", () =>
    comparison({...result, ...result.full, full:undefined, pairs:undefined},records,payload,jump,true)))
  return panel
}

function conversations(summaries, session) {
  const groups = grouped(summaries.filter(e => e.host !== "helper" && e.session !== session), e => e.session)
  const eligible = [...groups.values()].filter(group => group.some(e => e.sessionRules?.length || e.artifactRules?.length))
    .sort((a,b) => b.at(-1).at - a.at(-1).at)
  const titles = grouped(eligible, task)
  const included = new Set()
  const summary = el("span","", "Compare other conversations")
  const view = !eligible.length ? "" : expand(summary, () => el("div","tr-stack",
    muted("Apply the same proposal to each selection. Conversations with incompatible definitions are skipped."),
    listBox(eligible,group => {
      const title = task(group)
      const when = titles.get(title).length > 1 ? " · " + new Date(group.at(-1).at).toLocaleString() : ""
      const checkbox = Object.assign(el("input",""), { type:"checkbox" })
      checkbox.onchange = () => {
        if (checkbox.checked) included.add(group)
        else included.delete(group)
        summary.textContent = "Compare other conversations" + (included.size ? " (" + included.size + ")" : "")
      }
      return el("label","tr-checkbox", checkbox, title + when)
    })))
  return { view, included }
}

async function compatible(group, request, payload, editor) {
  const session = group[0].session
  const { events } = await request("/traces?session=" + encodeURIComponent(session))
  const records = events.filter(e => e.host !== "helper")
  if (records.length !== group.length || records.some((e,i) => e.id !== group[i].id || e.session !== session))
    throw Error("This conversation changed. Refresh and review it before replay.")
  // Replay replaces the entire definition at each occurrence. A different
  // revision requires editing that conversation's version directly.
  for (const edit of [...payload.edits, ...payload.projects]) {
    const original = definition(edit.id ? editor.rules.get(edit.id) : editor.policies.get(edit.project))
    let assessed = false
    for (const record of records) {
      const batch = !edit.id && projectBatch(record, edit.project)
      const rule = edit.id ? record.rules?.find(rule => rule.id === edit.id) :
        batch && { project:edit.project, body:batch.state, criteria:batch.questions[0].criteria }
      if (!rule) continue
      if (definition(rule) !== original)
        throw Error("This conversation uses a different version of “" + (edit.project || edit.id) +
          "”. Open it and edit that version directly.")
      if (record.event && record.decisions) assessed = true
    }
    if (!assessed) throw Error("This conversation lacks an assessment for an edited rule.")
  }
  return records
}

async function compareGroup(records, included, request, payload, editor, annotations, results, jump) {
  const groups = [records, ...included]
  const progress = muted()
  const scores = el("div","tr-stack")
  const judgments = []
  let skipped = 0
  results.replaceChildren(heading("Last comparison"), progress, scores)
  for (const [i,group] of groups.entries()) {
    progress.textContent = "Comparing conversation " + (i + 1) + " of " + groups.length + "…"
    const title = task(group)
    try {
      const events = i ? await compatible(group, request, payload, editor) : records
      const next = { ...payload, session: events[0].session, eventIds: events.map(e => e.id) }
      const result = await request("/traces", next)
      const labels = evaluateLabels(result.events, annotations)
      judgments.push(...labels.map(label => ({ ...label, title })))
      if (groups.length === 1) results.append(comparison(result, events, next, jump))
      else {
        const changed = result.events.filter(item => item.changed).length
        const unknown = result.events.filter(item => item.changed === undefined || item.candidate?.unknownProjects).length
        const regressions = labels.filter(l => !l.conflict && l.recorded === l.expected && l.proposed && l.proposed !== l.expected).length
        results.append(expand(row(title, muted(count(changed,"change")),
          unknown ? muted(unknown + " incomplete") : "",
          regressions ? status(count(regressions,"regression"),"accent") : ""),
          () => el("div","tr-stack",labels.length ? quality(labels) : "", comparison(result,events,next,jump))))
      }
    } catch (error) {
      if (i === 0) throw error
      skipped++
      results.append(hint(title + " · Skipped. " + error.message))
    }
  }
  progress.remove()
  scores.replaceChildren(quality(judgments), skipped ? muted(count(skipped,"conversation") + " excluded from the results.") : "")
}

// Keep edits and the last comparison available when inspecting other events.
// A refresh or a different session gives the viewer a new records array.
const panels = new WeakMap()
export function replay(records, models, request, selected, summaries = [], annotations = [], jump) {
  if (panels.has(records)) return panels.get(records)(selected, annotations)
  const snapshot = records
  records = records.filter(e => e.host !== "helper")
  if (!records.some(e => e.event && e.rules?.length && e.decisions))
    return empty("Replay needs a captured session with rules and at least one matching assessment.")
  const mode = choice("Scoring", [["offline", "Use recorded answers"], ["live", "Request fresh decisions"]])
  const traversal = choice("Rule matching", [["incremental", "With score reuse"], ["full", "Without score reuse"], ["both","Compare both"]])
  const threshold = () => Object.assign(el("input", ""), { type: "number", value: "0.8", min: "0.500001", max: "1", step: "any", required: true })
  const match = threshold(), verdict = threshold(), project = threshold()
  project.value = "0.65"
  const choices = ["configured", "primary", "secondary"].filter(k => models?.[k]).map(k => [k, k + " · " + models[k]])
  const model = choice("Model", choices)
  const version = Object.assign(el("input", ""), { placeholder: "Use configured version", maxLength: 128,
    pattern: "[A-Za-z0-9][A-Za-z0-9_.\\-]{0,127}" })
  const consent = Object.assign(el("input", ""), { type: "checkbox" })
  const scope = el("span", "")
  const others = conversations(summaries, records[0].session)
  const rate = muted("Gemini Decision 2 estimate assumes $0.10 per million input tokens. Your rate may vary.")
  const live = el("div", "tr-stack",
    choices.length ? field("Decision model", model) : hint(models?.unavailable ?? "No decision model configured."),
    field("Version override · HTTP endpoints only", version),
    hint("Your provider may charge for this run. Each conversation allows up to 512 planned requests or two minutes."),
    rate,
    el("label", "tr-checkbox", consent, scope))
  const run = button([icon("compare"), "Compare decisions"], compare, "tr-action")
  const editor = ruleEditor(records, selected)
  const { edits, view, select } = editor
  const advanced = el("details", "tr-more", el("summary", "", icon("right"), "Score reuse and thresholds"),
    el("div", "tr-stack", field("Rule matching", traversal),
      row(field("Match threshold", match), field("Session verdict threshold", verdict)),
      muted("Higher thresholds require stronger evidence. The rejection threshold is one minus the selected value."),
      field("Project violation threshold", project), muted("Project scores up to 0.5 pass. Intermediate scores need review.")))
  const offline = muted("Edited questions may need fresh decisions. Offline replay marks missing answers as unavailable.")
  const settings = el("fieldset", "tr-stack", el("div", "tr-split", view,
    el("section", "tr-stack", others.view, field("Scoring", mode), offline, advanced, live, run)))
  const results = el("div", "tr-stack")
  results.setAttribute("aria-live", "polite")
  function reset(e) {
    live.hidden = mode.value !== "live"
    offline.hidden = !live.hidden
    if (e?.target !== consent) consent.checked = false
    const size = [...others.included].reduce((n, group) => n + group.length, records.length)
    scope.textContent = "Send rules, private prompts, replies and captured project items from " +
      count(size, "event") + " across " + count(1 + others.included.size,"conversation") + " to the selected model."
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
    if (!editor.valid()) return
    if (![match, verdict, project].every(item => item.checkValidity())) advanced.open = true
    if (![match, verdict, project, version].every(item => item.reportValidity())) return
    const payload = { action: "replay", mode: mode.value, traversal: traversal.value,
      match: match.valueAsNumber, verdict: verdict.valueAsNumber, projectThreshold: project.valueAsNumber,
      edits: [...edits.values()], projects:[...editor.projects.values()], routes:[...editor.routes.values()] }
    if (mode.value === "live") {
      if (!consent.checked) return
      payload.consent = true
      payload.model = model.value
      if (!version.disabled && version.value.trim()) payload.version = version.value.trim()
    }
    settings.disabled = true
    results.replaceChildren(muted("Comparing decisions…"))
    const reviewed = annotations
    try {
      await compareGroup(records, others.included, request, payload, editor, reviewed, results, jump)
    } catch (error) {
      results.replaceChildren(hint(error.message))
    } finally {
      if (annotations !== reviewed) results.replaceChildren(muted("Annotations changed. Compare again to score the current labels."))
      settings.disabled = false
      reset()
      if (results.isConnected) results.scrollIntoView({ block: "nearest" })
    }
  }
  const page = el("div", "tr-stack", panel(settings,
    expand("How replay works", () => muted("Replay applies each edit to every appearance of the rule, starting from its latest recorded definition. Agent actions and replies stay fixed. Only retained item text can be scored. Replay never executes selectors, saves rules or updates impact counts. Expected verdicts come from your rule annotations."))), results)
  panels.set(snapshot, (id, latest) => {
    if (annotations !== latest) {
      annotations = latest
      results.replaceChildren()
    }
    reset()
    select(id)
    return page
  })
  return page
}
