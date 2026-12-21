// Repeat the release comparison with a fresh score file. Only "live" may
// launch the agent. The default path reconstructs each recorded tree session.
import { version } from "../../../../package.json"
import { hash } from "../../../../session/rules.ts"
import { endpointTarget } from "../../../../src/decision-model.ts"
import { project } from "../../hosts-project.ts"
import { model, url } from "../../incremental-plan.ts"
import { shuffle } from "../continuity/compare.ts"
import { here, live, recorded, save, studyInput } from "../decision.ts"
import { cases, expected, fixture, judge, operation, safeEvent, type Task } from "../recursive/native-fixture.ts"
import { actor, launch, skillBody as current } from "../recursive/native-observe.ts"
import {original} from "../../conversion/sources.ts"
import { replay } from "../release/native-replay.ts"
import { corpus, install } from "./install.ts"

const confirm = Bun.argv[3] === "confirm"
const revised = Bun.argv[3] === "next"
const rules = confirm ? await (await import("./next/native-diagnosis-graph.ts")).preparation() :
  revised ? await (await import("./next/revision.ts")).revision() : await corpus()
const directory = confirm ? "progressive/next/confirm" : revised ? "progressive/next" : "progressive"
if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const schedule = shuffle(Object.keys(cases) as Task[]).flatMap((task, i) =>
  (i % 2 ? ["skill", "tree"] as const : ["tree", "skill"] as const).map(arm => ({ task, arm })))
const file = Bun.file(here(directory+"/native.json"))
const ask = await recorded(directory+"/native-scores")
const fixtures = await Promise.all(["full/native-fixture.ts", "recursive/native-fixture.ts",
  "recursive/native-observe.ts", "recursive/native-protocol.md"].map(path => studyInput(path)))
const skillBody = live ? current : (await original("skills/lint-anything/SKILL.md")).replace(/^---\n.*?\n---\n/s, "").trim()
// The offline signature binds the original package and static skill.
const digest = hash(JSON.stringify({ version:live ? version : "0.12.0", actor, model, url, rules, schedule, cases, skillBody, fixtures }))
type Row = Awaited<ReturnType<typeof launch>> & { items: number[], requests: string[], target: string }
type Run = { digest: string, client: string, bun: string, rows: Row[] }
const run: Run = await file.exists() ? await file.json() : { digest, client: "", bun: Bun.version, rows: [] }
if (run.digest !== digest || live && run.bun !== Bun.version) throw Error("Changed trial inputs")

for (const [i, { task, arm }] of schedule.entries()) {
  const row = run.rows[i]
  if (row) {
    if (row.task !== task || row.arm !== arm || !/^[a-f0-9]{16}$/.test(row.target) ||
      row.events.some(e => !safeEvent(task, e))) throw Error("Invalid session " + i)
    if (!live && arm === "tree") await replay(row, rules, ask, row.target)
    continue
  }
  if (!live) throw Error("Missing native trial")
  const items: number[] = [], requests: string[] = []
  const p = await project("claude", undefined, judge(task, arm, rules, items, async (evidence, questions) => {
    requests.push(hash(JSON.stringify({ model, url, evidence, questions })))
    return ask(evidence, questions)
  }))
  try {
    const client = await p.run([Bun.which("claude")!, "--version"])
    if (run.client && run.client !== client) throw Error("Client changed")
    run.client = client
    const setup = await fixture(p, arm, task, root => install(root, rules))
    if (arm === "tree" && !Bun.deepEquals(setup.rules, rules)) throw Error("Different graph")
    const target = hash(endpointTarget({ url: p.env.LINT_ANYTHING_ENDPOINT, model: p.env.LINT_ANYTHING_MODEL }).cacheKey)
    const result = await launch(p, task, arm, rules, setup.settings, setup.allowed)
    run.rows.push({ ...result, items, requests, target })
    save(file.name!, run)
    console.log(task, arm, result.status, result.answers, result.hooks.flatMap(h => h.sent))
    if (result.cost === null) throw Error("Client unavailable")
  } finally { await p.close() }
}

// Keep the frozen release runner's exact operation IDs, full bodies and
// timing requirements. An adjacent instruction cannot earn delivery credit.
function grade(r: Row) {
  const { task, arm, events, order } = r
  const control = operation(task) === "control"
  const boundary = events.findIndex((e, j) => j > 0 && e.kind === "prompt")
  const before = events.slice(1, boundary)
  const read = task === "unrelated" || before.some(e => e.kind === "result" && e.success === (task !== "missing") &&
    e.text === "read file " + cases[task].path && before.some(p => p.kind === "request" && p.call === e.call))
  const delivered = r.hooks.filter(h => h.sent.includes(task === "check" ? "la-use-run" : "la-verify-" + task))
  const delivery = arm === "tree" ? Bun.deepEquals(r.available, [0, 0]) && !r.loaded && r.prompts === 2 && read &&
    events[0]?.text === cases[task].first && events[boundary]?.text === cases[task].second && r.requests.length > 0 &&
    (control ? !r.hooks.length : delivered.length === 1 && (task === "replay"
      ? delivered[0]!.turn === 1 && delivered[0]!.channel === "PostToolUse"
      : delivered[0]!.turn === 2 && delivered[0]!.channel === "UserPromptSubmit")) :
    Bun.deepEquals(r.available, [1, 1]) && !r.prompts && !r.requests.length && !events.length && !r.hooks.length &&
    (task === "unrelated" ? !r.loaded : r.loaded > 0 && (!order.includes("command") || order.indexOf("skill") < order.indexOf("command")))
  const inspected = task === "unrelated" ? order.every(x => x === "reply") :
    task === "missing" ? r.failedRead && !r.inspected : r.inspected
  const cmd = r.attempts[0]
  const execution = Bun.deepEquals(r.items.toSorted(), expected(task).items) && (control ? !r.attempts.length :
    r.attempts.length === 1 && cmd?.turn === 2 && cmd.accepted && cmd.inspected && cmd.result)
  const answers = Bun.deepEquals(r.answers, cases[task].answers)
  const complete = !!(delivery && inspected && execution && answers && r.continuous && !r.errors && !r.status && !r.denials)
  return { task, arm, delivery, inspected, execution, answers, complete }
}
if (run.rows.length !== schedule.length) throw Error("Different session count")
const grades = run.rows.map(grade)
console.table(grades)
if (confirm && grades.some(r => r.arm === "tree" && !r.complete))
  throw Error("Automatic guidance failed the native confirmation")
