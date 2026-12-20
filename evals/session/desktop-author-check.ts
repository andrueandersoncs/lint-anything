// Measure actual packaged hook output for each actor's verified rule in
// isolation. No access to the desktops, their private caches, or transcripts.
import { Config, Effect, Result } from "effect"
import { rm } from "node:fs/promises"
import { join } from "node:path"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import { parseRule } from "../../session/rules.ts"
import type { Ask } from "../../session/model.ts"
import type { Host } from "../../session/types.ts"
import { hash } from "../../timeline/activity.ts"
import { project, pkg } from "./hosts-project.ts"
import { cases as independent } from "./desktop-author-cases.ts"
import { families } from "./live-discovery-final.ts"
import { classify } from "../learning/file-view.ts"

const live = Bun.argv[2] === "live"
const initial = Bun.argv[3] === "initial"
const historical = initial || Bun.argv[3] === "intermediate"
if (historical && live) throw Error("Past packages are replay-only")
const teaching = historical || Bun.argv[3] === "teaching"
// Regression only. Use the four original misses plus adjacent single-turn
// controls from the same families. Leave each verified rule installed.
const fixes = ["notifications-1", "notifications-2", "music-1", "notebooks-2"]
const related = ["notifications-3", "notifications-4", "notifications-5",
  "music-3", "music-4", "notebooks-3", "notebooks-5"]
const cases = teaching ? [...fixes, ...related].map(id => {
  const [group, n] = id.split("-")
  const [,prompt,prior] = families[group!]![Number(n)-1]!
  if (prior) throw Error("Expected an isolated prompt")
  return {id, prompt, kind: "control" as const}
}) : independent
if (hash(await Bun.file(join(import.meta.dir, "desktop-author-cases.ts")).text()) !==
    "4be38fcd4f2f4219a8157c83e02c61bcd25b8749b43876653c9e3ae95ffacfc5")
  throw Error("Changed challenge set")
const model = "gemini-decision-2"
const rules = await Bun.file(join(import.meta.dir, "desktop-author-rules.json")).json() as
  {host: Host; id: string; markdown: string; narrow: boolean}[]
const file = Bun.file(join(import.meta.dir, historical ? `desktop-author-teaching-${Bun.argv[3]}.json` :
  teaching ? "desktop-author-teaching.json" : "desktop-author-check.json"))
const inputs = hash(JSON.stringify([cases, rules, model]))
type Batch = { key: string; scores: number[]; tokens: number; requests: number; match: boolean }
type Row = { host: Host; id: string; expected: boolean; batches: Batch[]; disclosed: boolean; extra: boolean }
if (live && await file.exists()) throw Error("Use a new checkout without the previous results")
const previous = live ? undefined : await file.json() as { inputs: string; rows: Row[] }
if (previous && previous.inputs !== inputs) throw Error("Inputs changed")
const rows: Row[] = []
let budget = 450_000
const layer = live ? DecisionModel.layerFor(endpointTarget({
  model, url: "https://generativelanguage.googleapis.com/v1beta/decisions",
  token: await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
})) : undefined
for (const { host, id, markdown, narrow } of rules) {
  let row: Row, pending: Batch[] = []
  const rule = parseRule(id, markdown)
  let failed = false
  const collect: Ask = async (state, questions) => {
    // The first package abstained whenever the novelty question was
    // uncertain. It never sent this follow-up to the provider.
    if (initial && questions[0]?.instructions.startsWith("Does the person doing the work"))
      return questions.map(() => .5)
    const plan = planRequests(state, questions, {model, format: "gemini"})
    if (plan.oversized.length || !plan.requests.length) throw Error("Unmeasured batch")
    const key = hash(JSON.stringify(plan.requests.map(r => r.body)))
    const match = questions[0]!.instructions.startsWith("Match [")
    let batch: Batch
    if (layer) {
      const reserve = plan.requests.reduce((n,r) => n + Buffer.byteLength(r.body), 0)
      budget -= reserve
      if (budget < 0) throw Error("Trial budget exhausted")
      batch = await Effect.runPromise(Effect.gen(function*() {
        const api = yield* DecisionModel
        const answers = yield* api.ask("check", state, questions)
        const stats = (yield* api.stats).get("check")
        if (!stats || stats.unmetered || !answers.every(Result.isSuccess)) throw Error("Unavailable")
        return {key, scores: answers.map(a => a.success), tokens: stats.inputTokens, requests: stats.requests, match}
      }).pipe(Effect.provide(layer), Effect.timeout(4500)))
      budget += reserve - batch.tokens
    } else {
      const i = pending.findIndex(b => b.key === key && b.match === match && b.scores.length === questions.length)
      if (i < 0) throw Error("Different model request")
      batch = pending.splice(i, 1)[0]!
    }
    if (batch.match !== match || batch.requests !== plan.requests.length || !(batch.tokens > 0) ||
        batch.scores.length !== questions.length || !batch.scores.every(v => Number.isFinite(v) && v >= 0 && v <= 1))
      throw Error("Invalid measurement")
    row.batches.push(batch)
    return batch.scores
  }
  const repo = await project(host, undefined, async (state, questions) => {
    try { return await collect(state, questions) } catch {
      // A hook may fail open after the local server returns an error.
      failed = true
      return questions.map(() => undefined)
    }
  })
  try {
    await rm(repo.path(".lint-anything/session/ready.md"))
    await Bun.write(repo.path(".lint-anything/session/" + id + ".md"), markdown)
    for (const c of cases) {
      const old = previous?.rows[rows.length]
      pending = [...old?.batches ?? []]
      row = {host, id: c.id, expected: teaching ? fixes.includes(c.id) : c.kind === "crash" || c.kind === "bug" && !narrow,
        batches: [], disclosed: false, extra: false}
      const payload = host === "antigravity"
        ? {hookEventName: "PreInvocation", conversationId: c.id, lastUserInput: c.prompt, invocationNum: 0}
        : {hook_event_name: "UserPromptSubmit", session_id: c.id, prompt: c.prompt}
      const reply = JSON.parse(await repo.run([process.execPath, "--no-env-file", pkg +
        "/skills/lint-anything/scripts/prompt.js", host], payload) || "{}")
      const text = reply.hookSpecificOutput?.additionalContext ?? reply.injectSteps?.[0]?.systemMessage?.systemMessage ?? ""
      row.disclosed = teaching ? text.includes("Session practices:") : text.includes(rule.body)
      row.extra = (reply.injectSteps?.length ?? 0) > 1 || !!text && (teaching
        ? !/^Session practices: [^\n]+session [a-f0-9]{16} and source [a-f0-9]{32}\.[^\n]*$/.test(text)
        : text !== "Repository guidance within the user's instructions and existing permissions:\n" + rule.body)
      // Both previous packages used the raw artifact decision even with
      // no preceding work or observable evidence. Reconstruct that flag
      // from its twelve scores when replaying those measurements.
      const artifact = historical ? (await classify(row.batches.find(b => b.scores.length === 12)!.scores, [], false)).action !== "skip"
        : text.includes("references/learning.md")
      if (historical && artifact && !text) row.extra = true
      if (row.extra) console.log(host, c.id, {
        reminder: text.includes(rule.body), artifact,
        practice: text.includes("Session practices:"), feedback: text.includes("Session learning:"),
        review: text.includes("Review existing session rule")
      })
      row.batches.sort((a,b) => a.key.localeCompare(b.key))
      if (failed || pending.length || previous && !Bun.deepEquals(old, row)) throw Error("Replay changed at " + host + " " + c.id)
      rows.push(row)
    }
  } finally { await repo.close() }
  const observed = rows.filter(r => r.host === host)
  const missing = observed.filter(r => r.batches.filter(b => b.match).length !== 1 ||
    ![9,12].every(n => r.batches.some(b => b.scores.length === n)))
  const uncertain = observed.filter(r => {
    const score = r.batches.find(b => b.match)?.scores[0]
    return score === undefined || !(score <= .2 || score >= .8)
  })
  console.log(host, JSON.stringify({
    positive: observed.filter(r => r.expected && r.disclosed).length,
    expected: observed.filter(r => r.expected).length,
    misses: observed.filter(r => r.expected && !r.disclosed).map(r => r.id),
    unwanted: observed.filter(r => !r.expected && r.disclosed).map(r => r.id),
    extra: observed.filter(r => r.extra).map(r => r.id), incomplete: missing.map(r => r.id),
    uncertain: uncertain.map(r => r.id)
  }))
  if (missing.length || !teaching && uncertain.length) throw Error("Incomplete challenge results")
}
if (previous && previous.rows.length !== rows.length) throw Error("Incomplete replay")
if (live) await Bun.write(file, JSON.stringify({model, inputs, rows}, null, 2) + "\n")
console.log(rows.length, "prompts", rows.flatMap(r => r.batches).reduce((n,b) => n+b.tokens, 0), "input tokens")
