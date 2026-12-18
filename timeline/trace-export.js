import { el, icon } from "./dom.js"
import { button, choice, expand, field, heading, hint, labels, muted, pair, pre, row, tabs } from "./trace-dom.js"
import { projectBatch } from "./trace-experiment.js"

// Keep the complete decision context. Even an undeclared compatibility peer
// can change a verdict, and a rejected check may have no matched rules.
export function decisionEvidence(event, annotation) {
  const [b, q] = annotation.question?.split(".").map(v => Number(v) - 1) ?? []
  const batch = event.steps.filter(s => s.kind === "model")[b]
  return {
    annotation,
    question: batch && { input: batch.state, question: batch.questions[q], score: batch.scores[q], error: batch.errors[q] },
    event
  }
}

function save(name, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }))
  Object.assign(el("a", ""), { href:url, download:name + ".json" }).click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

function text(value = "", rows = 2) {
  return Object.assign(el("textarea", ""), { value, rows, spellcheck:false })
}

// Review the intended labels independently. Never turn the model's own
// prediction into an expectation, particularly when exporting a mistake.
function sequence(event, annotation, selector) {
  const source = event.prefix?.length ? event.prefix : event.event ? [event.event] : []
  const fields = el("div", "tr-stack")
  const events = source.map(e => ({ ...e }))
  const expect = []
  const pick = (values, initial) => choice("Expected outcome", [["", "Choose an outcome"], ...values], initial)
  const applicable = pick([["yes", "Run the check"], ["no", "Skip the check"]],
    annotation.expected === "inapplicable" ? "no" : ["violation","pass"].includes(annotation.expected) ? "yes" : "")
  if (selector) fields.append(field("Expected at the end of the turn", applicable))
  for (const [i, e] of events.entries()) {
    const values = ["inapplicable", "inconclusive"]
    if (e.kind !== "prompt") values.push("pass", "violation")
    const label = pick(values, i === events.length - 1 ? annotation.expected : "")
    expect.push(label)
    const edit = text(e.text)
    edit.oninput = () => {
      if (edit.value) e.text = edit.value
      else delete e.text
    }
    fields.append(el("section", "tr-record",
      pair(heading((i + 1) + " · " + labels[e.kind]), selector ? "" : label),
      field("Evidence", edit), e.tool ? muted(e.tool, e.denied ? " · Denied" :
        e.success === false ? " · Failed" : e.success ? " · Succeeded" : "") : ""))
  }
  const raw = text("", 12)
  const edit = button("Edit JSON", () => {
    raw.value = JSON.stringify(value(), null, 2)
    fields.replaceChildren(field("Example array", raw))
  }, "tr-link")
  function value() {
    if (raw.parentNode) return JSON.parse(raw.value)
    return [selector ? { events, applicable: applicable.value ? applicable.value === "yes" : null } :
      { events, expect: expect.map(label => label.value) }]
  }
  fields.append(edit)
  return { fields, value }
}

function revisions(event, annotation) {
  const batch = projectBatch(event, annotation.rule)
  const result = event.steps.find(s => s.kind === "artifact" && s.rule === annotation.rule)
  const index = annotation.question ? Number(annotation.question.split(".")[1]) - 1 : 0
  const finding = result?.findings[index]
  const path = Object.assign(el("input", ""), { value:finding?.path ?? "", placeholder:"src/example.ts" })
  const fields = el("div", "tr-stack", field("Project-relative path", path))
  const start = batch?.questions[index]?.instructions
  if (start) fields.append(expand("Recorded item", () => pre(start)))
  function revision(label, expected) {
    const source = text(annotation.expected === expected ? start : "", 5)
    const line = Object.assign(el("input", ""), { type:"number", min:"1", value:"1" })
    fields.append(field(label, source), field("Target line", line))
    return () => ({ source:source.value, line:line.valueAsNumber })
  }
  const before = revision("Failing source", "violation")
  const after = revision("Passing source", "pass")
  return { fields, value: () => ({ path:path.value, before:before(), after:after() }) }
}

export function exportDialog(container, event, annotation, request) {
  const close = button(icon("close"), () => dialog.close(), "icon-button")
  close.setAttribute("aria-label", "Close export")
  const dialog = el("dialog", "tr-settings tr-export", pair(el("h2", "", "Export " + (annotation.rule || "decision")), close))
  dialog.setAttribute("aria-label", "Export decision")
  const options = [["evidence", "Evidence"]]
  if (event.prefix?.length || event.event) options.push(["session", "Session example"])
  if (event.kind === "stop") options.push(["selector", "Selector match"])
  if (event.artifactRules?.length || annotation.family === "artifact") options.push(["item", "File example"])
  const content = el("div", "tr-stack")
  const forms = new Map()
  function select(format) {
    const title = tabs(options, format, select, "Export format")
    if (format === "evidence") {
      const data = decisionEvidence(event, annotation)
      content.replaceChildren(title,
        hint("Includes the annotation and this event’s complete graph, prompts, model requests and recorded response. This file may contain private code or conversation text."),
        expand("Preview evidence", () => pre(data)),
        button("Download evidence", () => { save("trace-" + annotation.key, data); dialog.close() }, "tr-action"))
      return
    }
    if (!forms.has(format)) forms.set(format, format === "item" ?
      revisions(event, annotation) : sequence(event, annotation, format === "selector"))
    const form = forms.get(format)
    const error = el("div", "")
    error.setAttribute("role", "alert")
    const submit = button("Validate and download", async () => {
      submit.disabled = true
      try {
        const example = form.value()
        await request("/traces", { action:"validateExample", format, example })
        if (!dialog.open || !submit.isConnected) return
        save((annotation.rule || "example").replace(/[^a-z0-9_-]/gi, "-") +
          (format === "selector" ? ".matches" : ""), example)
        dialog.close()
      } catch (e) {
        error.replaceChildren(hint(e instanceof SyntaxError ? "Check the example JSON." : e.message))
      } finally { submit.disabled = false }
    }, "tr-action")
    content.replaceChildren(title,
      muted("Review the evidence and set the expected result. Validation is local and leaves your rules unchanged."),
      form.fields, error, row(submit),
      format === "item" ? "" : muted("Add the example to your development suite with a contrasting case. Keep final verification examples separate."))
  }
  dialog.append(content)
  dialog.onclose = () => dialog.remove()
  select("evidence")
  container.append(dialog)
  dialog.showModal()
}
