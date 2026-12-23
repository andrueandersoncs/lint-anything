// Final decision for an agent-authored draft. Development and held-out cases
// are separate so a broken selector never spends the final comparison.
import { mkdtemp, rename, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, Schema } from "effect"
import { DecisionModel } from "../src/decision-model.ts"
import { coversOutcomes } from "../src/example-coverage.ts"
import type { Item } from "../src/item.ts"
import { decide, defaultThreshold, judge, select } from "../src/lint.ts"
import { parsePolicy, type Policy } from "../src/policy.ts"
import { PendingReviews, withCompatibility } from "../session/compatibility.ts"
import { exclusive, read as readEvidence } from "../session/learning-store.ts"
import { reviewEvidence, withModel } from "../session/model.ts"
import { hash, loadRules, projectNodes, validate } from "../session/rules.ts"
import { loadProjectRules } from "./project-rules.ts"
import { hasSavedMatches, matchesFile, matchExamples, replayMatches, savedMatches } from "./project-review.ts"
import { checkFeedbackScope, corroborate } from "./maintenance.ts"
import { candidateFile, inactive, readCandidate, saveCandidate, supportingFeedback } from "./catalog.ts"
import { readCases, validateCases, targetLabel, targets, type ReplayCase } from "./examples.ts"
import { reviewInputs } from "./dispute.ts"
import { closeDisputes } from "../timeline/activity.ts"
import { rememberReview } from "../timeline/feedback.ts"
import { capture, eventFields, trace } from "../timeline/trace.ts"

const Name = Schema.String.check(Schema.isPattern(/^[\w-]+(?:\/[\w-]+)*$/))
const Review = Schema.Struct({
  name: Name,
  refinement: Schema.optional(Schema.NonEmptyString),
  correction: Schema.NonEmptyString.check(Schema.isMaxLength(500)),
  origin: Schema.optional(Schema.Literal("automatic")),
  session: Schema.optional(Schema.String),
  source: Schema.optional(Schema.String),
  merge: Schema.optional(Schema.Array(Name)),
  candidate: Schema.optional(Schema.NonEmptyString),
  guide: Schema.optional(Schema.NonEmptyString)
})
const rule = (name: string) => `.lint-anything/rules/${name}.md`
const examples = (name: string) => `.lint-anything/examples/${name}.json`
const read = async (path: string) => ((await Bun.file(path).exists()) ? Bun.file(path).text() : undefined)
const cell = (value: string) => value.replaceAll("|", "\\|").replaceAll("\n", " ")

// Preserve the same peer questions and filename order as a live Stop.
async function proposedGraph(policy: Policy, merge: readonly string[], scoped: boolean) {
  if (!scoped && !hasSavedMatches()) return
  const peers = (await loadProjectRules()).filter(p => p.name !== policy.name && !merge.includes(p.name))
  const policies = [...peers, policy].sort((a, b) => rule(a.name) < rule(b.name) ? -1 : 1)
  const graph = [...await loadRules(), ...projectNodes(policies)]
  validate(graph)
  return graph
}

// Preserve the original pair, labels and case names. Give colliding names
// from other suites a suffix, never silently overwrite an expectation.
function combine(suites: ReplayCase[][]) {
  const all: ReplayCase[] = []
  for (const example of suites.flat()) {
    const existing = all.find((c) => c.path === example.path && c.line === example.line &&
      c.item === example.item && c.source === example.source)
    if (existing) {
      if (existing.expect !== example.expect) throw new Error("Conflicting labels for " + example.path)
      continue
    }
    let name = example.name
    for (let i = 2; all.some((c) => c.name === name); i++) name = example.name + " " + i
    all.push({ ...example, name })
  }
  return all
}

function suite([before, after, ...cases]: ReplayCase[]) {
  const revision = (c: ReplayCase) => ({ source: c.source, line: c.line, item: c.item })
  return JSON.stringify({ path: before!.path, before: revision(before!), after: revision(after!), cases }, null, 2) + "\n"
}

async function verdict(policy: Policy, items: readonly Item[]) {
  if (!items.length) return ["missed"]
  const answers = await Effect.runPromise(
    judge(policy, items).pipe(Effect.provide(DecisionModel.layer(".lint-anything/cache")))
  )
  return decide(policy, items, answers, defaultThreshold).map((f) => f.verdict)
}

// A repaired rule applies to the entire selection. Keep other text
// verdicts stable, including breaches beside a confirmed false alarm.
async function verifyRefinement(prior: Policy, policy: Policy, items: readonly Item[], examples: readonly Item[]) {
  const text = items.filter(item => !item.media?.length)
  const disputed = new Set(examples)
  const preserved = text.length - disputed.size
  const original = preserved ? await verdict(prior, text) : []
  const proposed = await verdict(policy, text)
  for (const [i, item] of text.entries()) {
    if (disputed.has(item)) {
      if (proposed[i] !== "pass") throw Error("The original selected input still fails")
    } else if (proposed[i] !== original[i]) {
      throw Error("Changed the verdict of an undisputed text item")
    }
  }
  return preserved
}

async function review() {
  const {
    name,
    refinement,
    correction,
    origin,
    session,
    source: feedbackSource,
    merge = [],
    candidate,
    guide
  } = Schema.decodeUnknownSync(Review)(await Bun.stdin.json(), { onExcessProperty: "error" })
  const draft = ".lint-anything/drafts/" + name
  eventFields({ family:"artifact", title: "Artifact review · " + name })
  trace("lifecycle", { family:"artifact", action:"review", rule:name, candidate, correction, merge })
  const at = new Date().toISOString()
  const history = `.lint-anything/history/${name}/${at.replaceAll(":", "-")}.md`
  const directory = await mkdtemp(join(tmpdir(), "lint-anything-review-"))
  const report = [`# Review of ${name}`, "", correction, "", `Draft in \`${draft}\``, ""]
  const originals = new Map<string, string | undefined>()
  const previous: Policy[] = []
  const changed: string[] = []
  async function replace(path: string, content: string | undefined) {
    if (content === undefined) return rm(path, { force: true })
    const temp = path + "." + crypto.randomUUID()
    await Bun.write(temp, content)
    await rename(temp, path)
  }
  try {
    const suites: ReplayCase[][] = []
    for (const id of new Set([name, ...merge])) {
      const source = await read(rule(id))
      const saved = await read(examples(id))
      originals.set(rule(id), source)
      originals.set(examples(id), saved)
      if (source !== undefined) {
        previous.push(await Effect.runPromise(parsePolicy(id, source)))
        report.push("## Original " + id, "", "~~~~", source, "~~~~", "")
      } else if (id !== name) throw new Error("Missing policy " + id)
      if (saved !== undefined) suites.push(await readCases(examples(id)))
      else if (merge.length && source !== undefined) throw new Error("Cannot consolidate without examples for " + id)
    }
    async function draftText(file:string) {
      const path = draft + "/" + file
      const text = await Bun.file(path).text()
      if (refinement) originals.set(path,text)
      return text
    }
    suites.push(validateCases(JSON.parse(await draftText("examples.json")),draft+"/examples.json"))
    const source = await draftText("policy.md")
    report.push("## Proposed policy", "", "~~~~", source, "~~~~", "")
    const policy = await Effect.runPromise(parsePolicy(name, source))
    const prior = previous.find(p=>p.name===name)
    if (refinement && (!prior || merge.length || candidate || guide || origin))
      throw Error("Only refine the original active rule")
    const disputed = refinement && prior ? await reviewInputs(prior) : undefined
    if (refinement && disputed?.id !== refinement)
      throw Error("Missing or stale disputed finding")
    if (disputed && prior) {
      const routing = ({select,match,parents,evidence}:Policy)=>({select,match,parents,evidence})
      if (!Bun.deepEquals(routing(prior),routing(policy))) throw Error("Preserve the reviewed selector and scope")
      if (Bun.deepEquals(prior,policy)) throw Error("Unchanged rule")
      report.push("Confirmed false positives under review · "+disputed.rows.length, "")
    }
    const writes = new Map<string, string | undefined>()
    const labels = [...new Set([name, ...merge])].map(matchesFile)
    const saved = await Promise.all(labels.map(async file => await Bun.file(file).exists() ? readEvidence(file) : undefined))
    const scoped = !!(policy.match || policy.parents?.length || saved.some(text => text !== undefined))
    const graph = await proposedGraph(policy, merge, scoped)
    const proposal = candidate ? await readCandidate(candidate) : undefined
    if (candidate) {
      if (
        !proposal ||
        inactive(proposal) ||
        proposal.status !== "pending" ||
        new Set(proposal.sessions).size < 2
      )
        throw new Error("Need a pending candidate rule supported by at least two independent sessions")
      originals.set(candidateFile(candidate), await read(candidateFile(candidate)))
      const evidence = `.lint-anything/drafts/${candidate}/evidence`
      const supported = new Set<string>()
      for await (const file of new Bun.Glob("*.json").scan(evidence)) {
        const session = file.split("-")[0]!
        if (!proposal.sessions.includes(session)) continue
        supported.add(session)
        suites.push(await readCases(join(evidence, file)))
      }
      if (proposal.sessions.some((session) => !supported.has(session))) {
        throw new Error("Missing replay evidence for a supporting session in " + evidence)
      }
      const principle = proposal.body.split("\n")[0]!
      report.push("Candidate rule " + candidate + " · " + (guide ?? "repeated feedback only"), "")
      if (guide) originals.set(guide, await corroborate(guide, principle, policy.body))
      else await checkFeedbackScope(principle, supportingFeedback(proposal), policy.body)
    }
    const dev = combine(suites)
    if (!coversOutcomes(dev.map(c => c.expect), { violation: 2, pass: 3 })) {
      throw new Error("Include another violation and two allowed boundary cases before final review")
    }
    const unreproduced = new Set<Item>()
    if (disputed) {
      for (const item of disputed.examples) {
        const {path,lines} = item
        const passes = dev.filter(c=>c.expect==="pass" && (!path || path===c.path) &&
          (path && lines ? c.line !== undefined && c.line>=lines[0] && c.line<=lines[1] : c.item===item.id))
        if (!passes.length) throw Error("Include each disputed location as a passing development example")
        if (!path || !lines) unreproduced.add(item)
        if (!path) continue
        const source = await Bun.file(path).text()
        if (!passes.some(c=>c.source===source)) throw Error("Use the exact unchanged file as the disputed pass")
        originals.set(path,source)
      }
    }
    if (graph) {
      const checks = await savedMatches(graph, async file => {
        const data = await readEvidence(file)
        originals.set(file, data)
        return data
      }, name)
      originals.set(draft + "/policy.md", source)
      labels.forEach((file, index) => originals.set(file, saved[index]))
      if (scoped) {
        const path = draft + "/matches.json"
        originals.set(path, await readEvidence(path))
        const cases = matchExamples(...saved, originals.get(path))
        checks.set(name, cases)
        writes.set(matchesFile(name), JSON.stringify(cases, null, 2) + "\n")
        for (const file of labels.slice(1)) if (originals.get(file) !== undefined) writes.set(file, undefined)
      }
      if (checks.size) {
        report.push("Graph | Rule | Example | Expected | Observed", "---|---|---|---|---")
        await withModel((provider, key) => {
          const evidence = reviewEvidence(provider, !key.includes("+"))
          const ask = key.includes("+") ? evidence : withCompatibility(evidence, hash(key), new PendingReviews())
          return replayMatches(graph, checks, ask, report, "Draft")
        }, 120_000)
        report.push("")
      }
    }
    const columns = ["Case", "Location", "Expected", ...previous.map((p) => p.name), "Draft"]
    report.push("| " + columns.join(" | ") + " |", "|" + "---|".repeat(columns.length))
    async function check(cases: ReplayCase[]) {
      let failed = false
      for (const c of cases) {
        const row = [c.name, targetLabel(c), c.expect]
        const replay = (rule: Policy) => targets(rule, join(directory, crypto.randomUUID()), c)
        for (const original of previous) row.push((await verdict(original, await replay(original))).join(", "))
        const items = await replay(policy)
        if (c.item && c.expect === "pass") {
          for (const item of unreproduced) if (Bun.deepEquals(items[0], item)) unreproduced.delete(item)
        }
        const results = await verdict(policy, items)
        const ok = c.expect === "violation" ? results.includes("violation") : results.every((v) => v === "pass")
        if (!ok) failed = true
        row.push(results.join(", ") + (ok ? "" : " (failed)"))
        report.push("| " + row.map(cell).join(" | ") + " |")
        console.log(row.join("  "))
      }
      if (failed) throw new Error("Missing selector coverage or incorrect verdict")
    }
    await check(dev)
    if (unreproduced.size) throw Error("Reproduce the exact disputed text item in development replay")
    // A regression on current inputs rejects the draft before spending
    // the reserved cases. Recheck the snapshot under the publish lock below.
    if (disputed && prior) {
      const preserved = await verifyRefinement(prior, policy, disputed.items, disputed.examples)
      report.push("", "Rechecked the unchanged disputed input · pass")
      if (preserved) report.push("Unchanged verdicts on other text items · " + preserved)
    }
    // validateCases requires distinct before/after sources and assigns
    // violation/pass to them. Every additional case must also be unseen.
    const fresh = validateCases(JSON.parse(await draftText("final.json")),draft+"/final.json")
    const used = new Set(dev.map(c => c.source))
    for (const c of fresh) if (used.has(c.source))
      throw new Error("Reserve a distinct final violation and pass. Case " + c.name + " reuses development source.")
    const final = fresh.map((c) => ({ ...c, name: "final " + c.name }))
    await check(final)
    if (!disputed && !(await Effect.runPromise(select(policy))).length) throw new Error("Draft selects no real items")
    writes.set(examples(name), suite(combine([dev, final])))
    writes.set(rule(name), source)
    for (const id of merge) {
      if (id === name) continue
      writes.set(rule(id), undefined)
      writes.set(examples(id), undefined)
    }
    const publish = async () => {
      if (!Bun.deepEquals(graph, await proposedGraph(policy, merge, scoped)))
        throw new Error("Matching graph changed during review")
      for (const [path, snapshot] of originals) {
        if ((await read(path)) !== snapshot) throw new Error("File changed during review: " + path)
      }
      if (disputed && prior) {
        const current = await reviewInputs(prior)
        if (current?.id !== disputed.id || !Bun.deepEquals(current.items,disputed.items))
          throw Error("Review changed during verification")
      }
      for (const [path, content] of writes) {
        await replace(path, content)
        changed.push(path)
      }
      if (candidate && proposal) {
        await saveCandidate(candidate, {
          ...proposal,
          status: "promoted",
          body: proposal.body.replace(
            /^Inactive · .*$/m,
            `Promoted to ${name} with ${proposal.sessions.length} supporting sessions.`
          )
        })
        changed.push(candidateFile(candidate))
      }
      // Candidate promotions already identify their source in the review.
      if (origin === "automatic" && !candidate && !previous.length && !merge.length) {
        report.push("", "Origin · automatic")
      }
      report.push("", "Verified and activated " + name)
      await Bun.write(history, report.join("\n") + "\n")
      if (disputed) closeDisputes(disputed.rows)
      trace("lifecycle", { family:"artifact", action:"activated", rule:name, history })
      if (!previous.length && (origin === "automatic" || candidate)) eventFields({ learned:[name] })
      if (!previous.length && !merge.length) {
        rememberReview(name, at, { source: feedbackSource, session, candidate, sessions: proposal?.sessions })
      }
    }
    // Use the graph review lock only while publishing scoped changes. A
    // concurrent refactor must not remove a parent during commit or rollback.
    const commit = async () => {
      try { await publish() }
      catch (error) {
        for (const path of changed.reverse()) await replace(path, originals.get(path))
        throw error
      }
    }
    if (disputed || graph || previous.some(p => p.parents?.length)) await exclusive(commit)
    else await commit()
  } catch (error) {
    trace("lifecycle", { family:"artifact", action:"rejected", rule:name, history })
    report.push(
      "",
      "Failed draft. Active policies retained: " + (previous.map((p) => p.name).join(", ") || "none"),
      "",
      error instanceof Error ? error.message : "Verification failed"
    )
    await Bun.write(history, report.join("\n") + "\n")
    throw error
  } finally {
    console.log(history)
    await rm(directory, { recursive: true, force: true })
  }
}

await capture("review", review).catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
