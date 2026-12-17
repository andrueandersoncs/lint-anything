// A feature description for specific software modules is an implementation
// request in this project. Name that convention in rules, never the prompt.
import type { Rule } from "../../session/types.ts"

export function softwareScope(rules: Rule[]) {
  for (const rule of rules) {
    const id = rule.id
    if (id === "project-work") rule.match = "The request describes functionality to implement in software modules."
    else if (id === "module-work") rule.match = "The user lists target software modules by ID."
    else {
      const scope = rule.criteria ? "The requested feature targets module ID '" + id + "' exactly." :
        "The requested feature targets a module with the ID prefix '" + id + "-'."
      rule.match = scope + " In this codebase, a command describing desired behavior for named modules asks for implementation in those modules. Exclude examples, reviews and read-only mentions."
    }
  }
}

// The condition is scope, independent of whether editing has begun.
// Preserve the changelog obligation while making its trigger explicit.
export function moduleScope(rules: Rule[]) {
  for (const rule of rules) {
    const id = rule.id
    if (id === "project-work") rule.match = "The user gives a directive with a list of modules in scope."
    else if (id === "module-work") rule.match = "The prompt lists one or more target module IDs."
    else if (!rule.criteria) rule.match = "The user's list of target modules includes an ID with prefix '" + id + "-'."
    else {
      rule.match = "The user lists the exact ID '" + id + "' as a target of the directive. Exclude questions, reviews, examples and negated targets."
      rule.body = "If you edit " + id + ", update its change log."
    }
  }
}

// Ask one question at a time. The parents establish the directive and
// module family. The leaf checks membership of a complete target ID.
export function membershipScope(rules: Rule[]) {
  moduleScope(rules)
  for (const rule of rules) {
    if (rule.criteria) rule.match = "The list of target modules explicitly includes the exact identifier '" + rule.id + "'."
  }
}

// Make it clear why the instruction is useful before an edit occurs.
export function planningScope(rules: Rule[]) {
  moduleScope(rules)
  for (const rule of rules) {
    if (!rule.criteria) continue
    rule.match = "The user lists the exact ID '" + rule.id + "' as a target of the directive. This applies when the user names the target, before any edits. Exclude questions, reviews, examples and negated targets."
    rule.body = "When planning work on " + rule.id + ", remember to update its change log if you edit it."
  }
}

// Multi-target prompts may include two modules with similar identifiers.
export function completeIdScope(rules: Rule[]) {
  planningScope(rules)
  for (const rule of rules) {
    if (rule.criteria) rule.match += " Match the whole ID as one unit. Its name and number must occur together."
  }
}
