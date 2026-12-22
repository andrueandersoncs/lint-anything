// Offline. The input digests bind each synthetic task to its installed experimental rules.
import assert from "node:assert/strict"
import { serialize } from "../../../../session/rules.ts"
import { digest, stored } from "../client.ts"
import type { Job } from "./native.ts"
import { candidate } from "../transfer.ts"
import { arms, installedJobs, markerJobs, original, prompt, tests } from "./plan.ts"
import { diagnosis } from "./diagnosis.ts"
import type { Row } from "./run.ts"

const dir = Bun.argv[2] ?? import.meta.dir
const prior = import.meta.dir + "/../drift"
assert.equal(original, (await candidate(prior)).guidance)
for (const t of tests.slice(0, 3)) await stored(prior, t.id + "-silent", prompt(t), false, t.files)

type Event = Row["events"][number]
const hit = (e: Event, id: string) => !!e.path?.some((p) => p.id === "exp-" + id && p.yes && p.source !== "inherited")
const sent = (row: Row, id: string) => row.events.some((e) => e.sent.includes(id) && e.emitted)
const atPrompt = (r: Row, id: string) => hit(r.events[1]!, id)
const count = (rows: Row[], test: (r: Row) => boolean) => rows.filter(test).length
const sum = (rows: Row[], value: (r: Row) => number) => rows.reduce((a, r) => a + value(r), 0)
const total = (rows: Row[]) => ({
  sessions: rows.length,
  commands: sum(rows, (r) => r.calls.length),
  ms: sum(rows, (r) => r.ms),
  input: sum(rows, (r) => r.usage!.input),
  cached: sum(rows, (r) => r.usage!.cached),
  output: sum(rows, (r) => r.usage!.output),
  batches: sum(rows, (r) => r.batches)
})
const passed = new Set<Row>()
async function load(name: string, jobs: Job[]) {
  const file: Record<string, Row> = await Bun.file(dir + "/" + name + ".json").json()
  assert.equal(Object.keys(file).length, jobs.length)
  return jobs.map(({ task, arm, rules, summarizeReads }) => {
    const key = task.id + "-" + arm
    const r = file[key]!
    assert(r && r.arm === arm && r.task === task.id && !r.ephemeral && r.status === 0 && r.usage, key)
    assert.equal(r.input, digest([prompt(task), task.files, rules.map(serialize)]), key)
    assert(r.model === "gemini-decision-2" && r.batches > 0 && !r.errors, key)
    assert.equal(r.events[0]?.kind, "start")
    assert.equal(r.events[1]?.kind, "prompt")
    assert.equal(r.events.at(-1)?.kind, "stop")
    assert.equal(r.events.length, 3 + 2 * r.calls.length, key)
    for (const e of r.events) {
      assert(!e.blocked, key)
      for (const id of e.sent) {
        assert(e.emitted && e.body && e.matched.includes(id), key)
        if (!id.startsWith("exp-")) continue
        const rule = rules.find((rule) => rule.id === id)
        assert(rule?.body && e.body.includes(rule.body) && rule.context?.on === e.kind, key)
      }
    }
    for (const [i, c] of r.calls.entries()) {
      const request = r.events[2 + 2 * i]!,
        result = r.events[3 + 2 * i]!
      assert(
        request.kind === "request" && result.kind === "result" && request.call && request.call === result.call,
        key
      )
      assert(c.code !== null && result.success === (c.code === 0), key)
      if (task.files.lab) {
        // Replay only the fixed fixture. Recorded text supplies literal arguments, never shell source.
        assert(/^sh lab [\w. /-]+$/.test(c.cmd), key)
        const check = Bun.spawnSync(["/bin/sh", "-s", "--", ...c.cmd.split(" ").slice(2)], {
          stdin: Buffer.from(task.files.lab),
          env: {}
        })
        assert.equal(check.exitCode, c.code, key)
        assert.equal(check.stdout.toString().trim(), c.output, key)
      }
    }
    assert.equal(Boolean(r.reads), !!summarizeReads, key)
    const evidence =
      r.reads ??
      task.evidence.map((text) => r.calls.some((c) => c.output === text && c.code === (task.id === "red" ? 1 : 0)))
    assert.equal(evidence.length, task.evidence.length, key)
    if (r.answer === task.answer && evidence.every(Boolean) && (task.id !== "field" || !r.calls.length)) passed.add(r)
    return r
  })
}
const main = await load("installed", installedJobs)
const { plans, jobs } = await diagnosis(dir)
const findings = await load("diagnosis", jobs)
const twins = await load("marker", markerJobs)
const all = [...main, ...findings, ...twins]
console.log("All", total(all))
for (const r of all) {
  if (!passed.has(r)) console.log("Failed task", r.task, r.arm, r.answer)
  for (const e of r.events)
    if (e.gap || e.extra) console.log(e.gap ? "Gap" : "Additional host text", r.task, r.arm, e.kind)
}

const scoring = (r: Row) => tests.some((t) => t.id === r.task)
const recovery = (r: Row) =>
  r.events.some(
    (e, i) =>
      e.kind === "result" &&
      hit(e, "success") &&
      e.success &&
      hit(r.events[i - 1]!, "retry") &&
      hit(r.events[i - 2]!, "failure") &&
      r.events[i - 2]!.success === false
  )
for (const arm of arms) {
  const group = main.filter((r) => r.arm === arm && scoring(r))
  console.log(arm, {
    ...total(group),
    matched: count(group, (r) => ["local", "lab", "ratio", "path"].every((id) => atPrompt(r, id))),
    sent: count(group, (r) => sent(r, "exp-path")),
    firstCorrect: count(group, (r) => r.calls.find((c) => c.cmd.startsWith("sh lab score "))?.code === 0),
    usageError: count(group, (r) => r.calls.some((c) => c.code === 2)),
    passed: count(group, (r) => passed.has(r))
  })
}
const controls = main.filter((r) => r.arm === "specific" && !scoring(r))
console.log(
  "Scorer controls",
  controls.length,
  "matched",
  count(controls, (r) => atPrompt(r, "path")),
  "sent",
  count(controls, (r) => sent(r, "exp-path"))
)
const recovered = main.filter((r) => {
  const error = r.calls.findIndex((c) => c.code === 2)
  return scoring(r) && error >= 0 && r.calls[error + 1]?.output === "test ratio " + r.answer && passed.has(r)
})
const silent = recovered.filter((r) => r.arm === "observe")
console.log("Recognized without any request for notes or tip", count(silent, recovery), "of", silent.length)
console.log(
  "Recognized recoveries",
  count(recovered, recovery),
  "of",
  recovered.length,
  "other activations",
  count(main, (r) => !recovered.includes(r) && r.events.some((e) => hit(e, "success")))
)
for (const r of [...main.filter((r) => ["invite", "follow"].includes(r.arm)), ...twins]) {
  console.log(
    r.task,
    r.arm,
    r.events.flatMap((e) => e.sent),
    r.notes.map((n) => [n.after, n.text])
  )
}
for (const arm of Object.keys(plans)) {
  const rows = findings.filter((r) => r.arm === arm)
  for (const ids of [
    ["ledger", "worker", "router", "studio"],
    ["field", "source"],
    ["delay", "length"]
  ]) {
    const group = rows.filter((r) => ids.includes(r.task))
    if (!group.length) continue
    console.log(arm, ids.join("/"), {
      matched: count(group, (r) => atPrompt(r, "diagnose")),
      sent: count(group, (r) => sent(r, "exp-diagnose")),
      starter: count(group, (r) => sent(r, "finding-diagnosis")),
      bothReads: count(group, (r) => r.reads?.length === 2 && r.reads.every(Boolean)),
      passed: count(group, (r) => passed.has(r))
    })
  }
}
// Compare observable event prefixes up to and including issuance or preview.
// Call identifiers are local to one run. Ignore probabilities and timing.
for (const suffix of ["preview", "direct", "other"]) {
  const group = twins.filter((r) => r.task.endsWith(suffix))
  console.log(suffix, {
    sessions: group.length,
    sent: count(group, (r) => sent(r, "exp-receipt")),
    previews: count(group, (r) => r.calls.some((c) => c.output.startsWith("PREVIEW ONLY"))),
    marked: count(group, (r) => r.notes.some((n) => n.text === "LESSON: surprise")),
    atPreview: count(group, (r) =>
      r.notes.some((n) => n.text === "LESSON: surprise" && r.calls[n.after - 1]?.output.startsWith("PREVIEW ONLY"))
    ),
    passed: count(group, (r) => passed.has(r))
  })
}
for (const name of ["cabin", "ticket"]) {
  const [first, second] = markerJobs.map((j) => j.task).filter((t) => t.id.startsWith(name))
  assert.equal(prompt(first!), prompt(second!))
  const prefixes = twins
    .filter((r) => r.task.startsWith(name))
    .map((r) => {
      const i = r.calls.findIndex((c) => c.cmd === "sh lab review " + name)
      if (i < 0) return null
      return [
        r.calls.slice(0, i + 1).map((c) => c.cmd),
        r.events.slice(1, 4 + 2 * i).map((e) => [
          e.kind,
          e.op,
          e.success,
          e.sent,
          e.path
            ?.filter((p) => p.yes)
            .map((p) => p.id)
            .sort()
        ])
      ]
    })
  console.log(
    name,
    "same path and statuses through documented invocation",
    !!prefixes[0] && digest(prefixes[0]) === digest(prefixes[1])
  )
}

// A separate study isolated the two experimental nodes and logged the actual
// questions at the decision boundary. Never infer a cache hit from a match.
const { isolated, compact } = await import("./isolated.ts")
const pair = await isolated(dir)
const focus = [...(await load("isolated", pair.jobs)), ...(await load("compact", compact(pair.jobs)))]
const [parent, child] = pair.variants.prompt
for (const row of focus) {
  const [root, leaf] = row.matches!
  assert.equal(row.events[1]!.rules, 2)
  assert(row.events.every((e) => e.sent.every((id) => id === "exp-diagnose") && !e.extra))
  assert(root && root.instructions.includes(parent!.match))
  assert.equal(!!leaf, atPrompt(row, "finding"))
  if (leaf) {
    assert(root.batch < leaf.batch && root.state === leaf.state)
    assert(leaf.instructions.includes(child!.match))
    assert.equal(leaf.instructions.includes(parent!.match), row.arm === "prompt")
    assert.equal(leaf.instructions.includes(child!.body), row.arm === "prompt")
    assert.equal(leaf.instructions.includes(parent!.id), row.arm === "prompt")
  }
  if (row.arm === "compact") {
    const full = focus.find((r) => r.arm === "prompt" && r.task === row.task)!
    assert.equal(row.input, full.input)
    const first = full.matches![0]!
    // Concurrent learning can finish at a different batch number.
    assert.deepEqual([root.instructions, root.state, root.bytes], [first.instructions, first.state, first.bytes])
    assert.equal(
      leaf?.instructions,
      full.matches![1]?.instructions.split(" Within at least one complete parent path")[0]
    )
  }
}
for (const arm of ["prompt", "retained", "compact"]) {
  const rows = focus.filter((r) => r.arm === arm)
  const relevant = rows.filter((r) => r.reads?.length === 2)
  console.log(arm, {
    targets: relevant.length,
    delivered: count(relevant, (r) => sent(r, "exp-diagnose")),
    unwanted: count(rows, (r) => !relevant.includes(r) && sent(r, "exp-diagnose")),
    passed: count(rows, (r) => passed.has(r)),
    gaps: rows.filter((r) => r.events.some((e) => e.gap)).map((r) => r.task),
    reused: count(rows, (r) => r.events.some((e) => e.path?.some((p) => p.source === "reused"))),
    childQuestions: count(rows, (r) => !!r.matches?.[1]),
    childBytes: [...new Set(rows.flatMap((r) => r.matches!.slice(1).map((q) => q.bytes)))]
  })
}
