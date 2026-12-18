// Validation only. Never write a fixture or invoke a selector from the viewer.
import { Schema } from "effect"
import { validateCases } from "../learning/examples.ts"
import { selectorCases } from "../learning/project-review.ts"
import { Suite, verifyTraces } from "../session/learning-store.ts"

export function validateExample(format: unknown, value: unknown) {
  try {
    if (format === "item") validateCases(value, "Example")
    else {
      if (!Array.isArray(value) || !value.length) return "Include at least one example."
      if (format === "selector") selectorCases(JSON.stringify(value))
      else if (format === "session") {
        const cases = Schema.decodeUnknownSync(Suite)(value, { onExcessProperty: "error" })
        verifyTraces(cases, false)
        if (cases.some(c => c.events.some((e,i) => e.kind === "prompt" &&
          (c.expect[i] === "pass" || c.expect[i] === "violation"))))
          return "A prompt can match or be inapplicable. Only later actions or replies can pass or violate a rule."
      } else return "Choose a supported example type."
    }
  } catch (e) {
    if (e instanceof Error && !Schema.isSchemaError(e)) return e.message
    return format === "item" ? "Enter a file path, two different revisions and a target line in each." :
      "Use the example format shown, one line of up to 500 characters per message, and a label for every event."
  }
}
