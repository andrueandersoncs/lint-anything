import { lstatSync, readdirSync } from "node:fs"
import { dirname } from "node:path"
import { safeText } from "./privacy.ts"
import { toolName } from "./operations.ts"
import type { Policy } from "../src/policy.ts"
import type { Event, Guard, Rule } from "./types.ts"

export const hash = (value: string) => new Bun.CryptoHasher("sha256").update(value).digest("hex").slice(0, 16)
export const version = (rule: Rule) => hash(serialize(rule))
export const selectorId = (name: string) => "@selector:" + hash(name)
export const projectRoot = "@project"

// Only the Stop adapter holds executable selectors. Matching and replay
// see the named evidence source and its conditions, never the command.
export function projectNodes(policies: readonly Policy[], standalone = false): Rule[] {
  const nodes: Rule[] = []
  let common = false
  for (const { name, match, parents, evidence } of policies) {
    const scoped = !!(match || parents?.length)
    if (standalone && scoped) continue
    const inherit = !standalone && !scoped
    if (inherit && !common) {
      // Project relevance is established by the task and attempted work.
      // Only the selector can establish what the files actually contain.
      nodes.push({ id: projectRoot, body: "", evidence: ["prompt","request"], match:
        "The user asked the agent to work on the project or the agent attempted project work. This includes investigation and review even without edits." })
      common = true
    }
    nodes.push({ id: selectorId(name), project: name, match: match ?? "", body: "",
      parents: inherit ? [projectRoot] : parents, evidence })
  }
  return nodes
}

const identifier = /^[a-z0-9][a-z0-9_-]{0,79}$/
const text = (value: unknown): value is string =>
  typeof value === "string" && !!value.trim() && value.length <= 2000 && safeText(value)

export function isGuard(value: unknown): value is Guard {
  let remaining = 32
  function visit(node: unknown, depth: number): boolean {
    if (depth > 8 || --remaining < 0 || !node || typeof node !== "object" || Array.isArray(node)) return false
    const entries = Object.entries(node)
    if (entries.length !== 1) return false
    const [key, operand] = entries[0]!
    switch (key) {
      case "all": case "any":
        return Array.isArray(operand) && operand.length > 0 && operand.every(child => visit(child, depth + 1))
      case "after": return visit(operand, depth + 1)
      case "event": return ["prompt", "request", "result", "stop"].includes(operand)
      case "tool": case "match": return text(operand)
      case "signal": return typeof operand === "string" && identifier.test(operand)
      case "operation": return text(operand) && operand === operand.trim() && !/[\r\n]/.test(operand)
      case "success": return typeof operand === "boolean"
      default: return false
    }
  }
  return visit(value, 1)
}

export function inCheckScope({checkEvidence, checkTools}: Rule, event: Event) {
  return !checkEvidence || event.kind === "prompt" || checkEvidence.includes(event.kind) &&
    (!checkTools || event.kind === "stop" || !event.tool || checkTools.includes(event.tool))
}

function check(rule: Rule) {
  const { id, match, parents, conflicts, evidence, body, criteria } = rule
  const selector = rule.project !== undefined
  const validId = selector ? typeof rule.project === "string" && !!rule.project && id === selectorId(rule.project) :
    id === projectRoot ? !criteria && !parents?.length : typeof id === "string" && identifier.test(id)
  if (rule.matchWindow !== undefined && (selector || id === projectRoot || rule.matchWindow !== "turn"))
    throw Error("Invalid matching window")
  const c = rule.context
  if (c !== undefined && (!c || typeof c !== "object" || selector || id === projectRoot ||
      Object.keys(c).some(k => !["on","keep","later","close","compare"].includes(k)) ||
      c.compare !== undefined && (!criteria || typeof c.compare !== "boolean") ||
      !["prompt","request","result","stop","question"].includes(c.on) ||
      c.later !== undefined && (typeof c.later !== "boolean" || !parents?.length) ||
      c.keep !== undefined && typeof c.keep !== "boolean" ||
      c.close !== undefined && (typeof c.close !== "string" || !identifier.test(c.close) || c.keep) ||
      rule.matchWindow || evidence || (!match && (!rule.when || c.on === "question")) ||
      c.on === "question" && (criteria || c.close || c.keep === false) ||
      match === "_" && (parents?.length !== 1 || c.on === "question" || rule.when)))
    throw Error("Invalid contextual case")
  const check = rule.checkEvidence
  if (check !== undefined && (!criteria || !Array.isArray(check) || !check.length ||
      new Set(check).size !== check.length || !check.some(k => k !== "prompt") ||
      check.some(k => !["prompt","request","result","stop"].includes(k)) ||
      check.includes("result") && !check.includes("request")))
    throw Error("Invalid verdict evidence. Include requests when checking results.")
  const tools = rule.checkTools
  if (tools !== undefined && (!criteria || !check?.includes("request") || !Array.isArray(tools) ||
      !tools.length || new Set(tools).size !== tools.length ||
      !tools.every(toolName)))
    throw Error("Verdict tools require request evidence and distinct host tool names.")
  if (rule.enforce !== undefined && (!criteria || !isGuard(rule.enforce)))
    throw new Error("Invalid enforcement guard on session rule")
  if (rule.when !== undefined && (selector || id === projectRoot || !isGuard(rule.when)))
    throw new Error("Invalid applicability condition on session rule")
  // Factoring identical non-contextual roots moves their only question
  // to a router. Each effect must explicitly inherit that same input.
  const inherited = !c && !rule.when && criteria && parents?.length === 1
  if (!validId || selector && (criteria || conflicts) || !((selector || inherited || rule.when && (!criteria || c)) && match === "" || text(match)) ||
    ![parents, conflicts, evidence].every(ids => ids === undefined ||
      Array.isArray(ids) && new Set(ids).size === ids.length &&
        ids.every(value => typeof value === "string" && (identifier.test(value) ||
          selector && ids === parents && value === projectRoot))) ||
    evidence && (!evidence.length || evidence.some(k => !["prompt", "request", "result", "stop"].includes(k))) ||
    typeof body !== "string" || (criteria === undefined ? body.trim() !== "" :
      !criteria || !text(body) || !text(criteria.true) || !text(criteria.false) || Object.keys(criteria).length !== 2)) {
    throw new Error("Invalid session rule or routing condition")
  }
}

export function parseRule(id: string, source: string): Rule {
  if (!identifier.test(id)) throw new Error("Invalid session rule ID")
  const header = /^---\r?\n(.*?)\r?\n---(?:\r?\n|$)/s.exec(source)
  if (!header) throw new Error("Missing session rule frontmatter")
  const fields = Bun.YAML.parse(header[1]!) as Omit<Rule, "id" | "body">
  if (!fields || typeof fields !== "object" ||
    Object.keys(fields).some(key => !["match", "parents", "conflicts", "evidence", "matchWindow", "context", "checkEvidence","checkTools", "criteria", "enforce", "when"].includes(key))) {
    throw new Error("Unknown session rule field")
  }
  if (fields.match === undefined && !fields.context && fields.criteria && !fields.when && fields.parents?.length)
    throw Error("Declare an empty match explicitly to inherit a router condition")
  const rule = { ...fields, match: fields.match === undefined ? "" : fields.match, id, body: source.slice(header[0].length).trim() }
  check(rule)
  return rule
}

type Case = Pick<Rule,"match"|"when"|"context"|"evidence"|"matchWindow">

// A contextual node has one semantic question about its current event.
// Older deployments encoded that question as a single guard. Read both
// forms for comparison, but write new questions in the canonical form.
export function localCase(node:Rule): Rule
export function localCase(node:Case): Case
export function localCase(node:Case): Case {
  if (!node.context || !node.when || !("match" in node.when)) return node
  if (node.match) throw Error("Use one current-event match per node. Put the next distinction in a child.")
  if (node.when.match === "_") throw Error("Write a default case explicitly in match.")
  return {...node, match:node.when.match, when:undefined}
}

function currentQuestion(test:Guard): boolean {
  if ("all" in test) return test.all.some(currentQuestion)
  if ("any" in test) return test.any.some(currentQuestion)
  // A question behind 'after' concerns an earlier event.
  return "match" in test
}

function checkLocalCase(next:Case) {
  if (next.context && next.when && currentQuestion(next.when))
    throw Error("Write the current-event question in match. Split independent questions into separate nodes.")
}

export function authorCase(rule:Rule, previous?:Rule): Rule {
  const next = localCase(rule)
  checkLocalCase(next)
  return next
}

// Converting an existing guide and reviewing a new session proposal share
// the same router identities. The immediate parents distinguish two paths.
export function conditionPath(path: readonly Case[],
  parents?: string[], existing: readonly Rule[] = []) {
  const rules: Rule[] = []
  for (const item of path) {
    const next = localCase(item)
    checkLocalCase(next)
    const {match,when,evidence,matchWindow,context} = next
    const condition = {match,when,evidence,matchWindow,context,parents:parents?.length ? parents : undefined,body:""}
    const id = () => "condition-"+hash(JSON.stringify(condition))
    // Empty and omitted roots mean the same thing. Prefer the canonical
    // conversion ID, but keep a published empty-array path and its children.
    let key = id()
    if (!condition.parents && existing.length && !existing.some(rule => rule.id === key)) {
      condition.parents = []
      const legacy = id()
      if (existing.some(rule => rule.id === legacy)) key = legacy
      else condition.parents = undefined
    }
    // Reuse named routers too. Match timing, guards and every incoming edge.
    if (context && !existing.some(r=>r.id===key)) {
      const prior = existing.find(r => !r.criteria && localCase(r).match===match &&
        Bun.deepEquals(r.parents ?? [],parents ?? []) && Bun.deepEquals(r.context,context) &&
        Bun.deepEquals(localCase(r).when,when))
      if (prior) {
        rules.push(prior)
        parents = [prior.id]
        continue
      }
    }
    rules.push({...condition,id:key})
    parents = [key]
  }
  return { rules, parents }
}

export function serialize(rule: Rule) {
  check(rule)
  const { match, parents, conflicts, evidence, matchWindow, context, checkEvidence, checkTools, when, enforce, criteria, body } = rule
  const fields = Object.entries({ match, parents, conflicts, evidence, matchWindow, context, checkEvidence, checkTools, when, enforce, criteria })
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => key + ": " + JSON.stringify(value))
  const source = ["---", ...fields, "---", "", body.trim(), ""].join("\n")
  if ((when || enforce) && Buffer.byteLength(source) > 32_768) throw new Error("Session rule is too large")
  return source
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
      if (!rule.project && !!parent.context !== !!rule.context)
        throw Error("Use contextual cases on the entire parent path")
      if (rule.criteria && !rule.context && !rule.match && (parent.criteria || !parent.match || parent.project ||
          parent.matchWindow !== rule.matchWindow || !Bun.deepEquals(parent.evidence?.toSorted(),rule.evidence?.toSorted())))
        throw Error("An inherited effect requires the same evidence as its router")
      if (rule.context?.later && !parent.context?.keep && parent.context?.on !== "question")
        throw Error("A later case requires a retained parent")
      if (parent.context?.on === "question" && rule.context?.on !== "prompt")
        throw Error("A question requires a human reply")
      if (rule.matchWindow && !parent.matchWindow)
        throw Error("A turn-scoped match requires turn-scoped ancestors")
    }
    for (const id of rule.conflicts ?? []) {
      if (rule.id === id || !byId.get(id)?.criteria || !rule.criteria) throw new Error("Invalid session rule conflict")
    }
    visiting.delete(rule.id)
    const parents = rule.parents?.map(id => versions.get(id))
    // A default also depends on all explicit alternatives, even when
    // those alternatives have another path. Reject hidden back edges.
    if (rule.context && rule.match === "_") {
      for (const peer of rules) if (peer.context?.on === rule.context.on && peer.match !== "_" &&
        peer.parents?.includes(rule.parents![0]!)) {
        visit(peer)
        parents!.push(peer.id,versions.get(peer.id))
      }
    }
    const own = rule.project ? hash(JSON.stringify([rule.project, version(rule)])) : version(rule)
    versions.set(rule.id, parents?.length ? hash(JSON.stringify([own, parents])) : own)
  }
  rules.forEach(visit)
  const defaults = new Set<string>()
  for (const rule of rules) {
    const c = rule.context
    if (!c) continue
    if (rule.match === "_") {
      const key = rule.parents![0] + ":" + c.on
      if (defaults.has(key) || !rules.some(r => r.match !== "_" && r.context?.on === c.on &&
          r.parents?.includes(rule.parents![0]!))) throw Error("A local default needs explicit alternatives and must be unique")
      defaults.add(key)
    }
    if (c.close) {
      const ancestors = new Set(rule.parents)
      for (const id of ancestors) for (const p of byId.get(id)!.parents ?? []) ancestors.add(p)
      if (!ancestors.has(c.close) || !(byId.get(c.close)?.context?.keep || byId.get(c.close)?.context?.on === "question")) throw Error("A return must close an ancestor")
    }
  }
  return versions
}

// Development hooks read the graph next to the entry point. Selectors,
// review writes and session data stay in the working checkout.
export let graphRoot = ""
export function useDevelopmentGraph(source = dirname(import.meta.dir)) {
  graphRoot = source
}

export async function loadRuleGraph() {
  const root = graphRoot ? graphRoot + "/.lint-anything" : ".lint-anything"
  const directory = root + "/session"
  const rules: Rule[] = []
  for (const path of [root, directory]) {
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (!stat) return { rules, versions: new Map<string, string>() }
    if (!stat.isDirectory()) throw new Error("Invalid session rule directory")
  }
  for (const name of readdirSync(directory).sort()) {
    if (!name.endsWith(".md")) continue
    const path = directory + "/" + name
    const stat = lstatSync(path)
    if (!stat.isFile() || stat.size > 32_768) throw new Error("Invalid session rule file")
    rules.push(parseRule(name.slice(0, -3), await Bun.file(path).text()))
  }
  return { rules, versions: validate(rules) }
}

export async function loadRules(): Promise<Rule[]> {
  return (await loadRuleGraph()).rules
}
