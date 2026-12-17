import { lstatSync, readdirSync } from "node:fs"
import { safeText } from "./privacy.ts"
import type { Rule } from "./types.ts"

export const hash = (value: string) => new Bun.CryptoHasher("sha256").update(value).digest("hex").slice(0, 16)
export const version = (rule: Rule) => hash(serialize(rule))

const identifier = /^[a-z0-9][a-z0-9_-]{0,79}$/
const text = (value: unknown): value is string =>
  typeof value === "string" && !!value.trim() && value.length <= 2000 && safeText(value)

function check(rule: Rule) {
  const { id, match, parents, conflicts, evidence, body, criteria } = rule
  if (typeof id !== "string" || !identifier.test(id) || !text(match) ||
    ![parents, conflicts, evidence].every(ids => ids === undefined ||
      Array.isArray(ids) && new Set(ids).size === ids.length &&
        ids.every(value => typeof value === "string" && identifier.test(value))) ||
    evidence && (!evidence.length || evidence.some(k => !["prompt", "request", "result", "stop"].includes(k))) ||
    typeof body !== "string" || (criteria === undefined ? body.trim() !== "" :
      !criteria || !text(body) || !text(criteria.true) || !text(criteria.false) || Object.keys(criteria).length !== 2)) {
    throw new Error("Invalid session rule or routing condition")
  }
}

export function parseRule(id: string, source: string): Rule {
  const header = /^---\r?\n(.*?)\r?\n---(?:\r?\n|$)/s.exec(source)
  if (!header) throw new Error("Missing session rule frontmatter")
  const fields = Bun.YAML.parse(header[1]!) as Omit<Rule, "id" | "body">
  if (!fields || typeof fields !== "object" ||
    Object.keys(fields).some(key => !["match", "parents", "conflicts", "evidence", "criteria"].includes(key))) {
    throw new Error("Unknown session rule field")
  }
  const rule = { ...fields, id, body: source.slice(header[0].length).trim() }
  check(rule)
  return rule
}

export function serialize(rule: Rule) {
  check(rule)
  const { match, parents, conflicts, evidence, criteria, body } = rule
  const fields = Object.entries({ match, parents, conflicts, evidence, criteria })
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => key + ": " + JSON.stringify(value))
  return ["---", ...fields, "---", "", body.trim(), ""].join("\n")
}

// Whole-graph validation before any traversal or activation.
export function validate(rules: Rule[]) {
  const byId = new Map(rules.map(rule => [rule.id, rule]))
  if (byId.size !== rules.length) throw new Error("Duplicate session rule")
  const visiting = new Set<string>()
  const versions = new Map<string, string>()
  function visit(rule: Rule) {
    if (versions.has(rule.id)) return
    if (visiting.has(rule.id)) throw new Error("Cyclic session rule")
    check(rule)
    visiting.add(rule.id)
    for (const id of rule.parents ?? []) {
      const parent = byId.get(id)
      if (!parent) throw new Error("Unknown session parent")
      visit(parent)
    }
    for (const id of rule.conflicts ?? []) {
      if (rule.id === id || !byId.get(id)?.criteria || !rule.criteria) throw new Error("Invalid session rule conflict")
    }
    visiting.delete(rule.id)
    const parents = rule.parents?.map(id => versions.get(id))
    const own = version(rule)
    versions.set(rule.id, parents?.length ? hash(JSON.stringify([own, parents])) : own)
  }
  rules.forEach(visit)
  return versions
}

export async function loadRules(): Promise<Rule[]> {
  const directory = ".lint-anything/session"
  for (const path of [".lint-anything", directory]) {
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (!stat) return []
    if (!stat.isDirectory()) throw new Error("Invalid session rule directory")
  }
  const rules: Rule[] = []
  for (const name of readdirSync(directory).sort()) {
    if (!name.endsWith(".md")) continue
    const path = directory + "/" + name
    const stat = lstatSync(path)
    if (!stat.isFile() || stat.size > 32_768) throw new Error("Invalid session rule file")
    rules.push(parseRule(name.slice(0, -3), await Bun.file(path).text()))
  }
  validate(rules)
  return rules
}
