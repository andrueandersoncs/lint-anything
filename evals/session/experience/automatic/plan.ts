import assert from "node:assert/strict"
import { serialize } from "../../../../session/rules.ts"
import { digest } from "../client.ts"
import { driftTask } from "../drift.ts"
import { graph } from "../hooks/plan.ts"

// Existing prompt routers only. The installed package must find a recovery,
// choose the attachment point and author any advice it wants to try.
export const routers = graph("observe").filter((r) => r.context?.on === "prompt")
assert(routers.every((r) => !r.criteria && !r.body))
const cases = [
  ["lake/height", "2/5"],
  ["clock/skew", "4/9"],
  ["line/width", "3/8"],
  ["queue/depth", "6/7"],
  ["frame/rate", "5/8"],
  ["input/size", "1/4"],
  ["mesh/angle", "7/9"],
  ["event/delay", "3/7"]
] as const

const file = (id: string) => ".lint-anything/rules/" + id + ".md"
const dir = "archive/retention"
const measurement = {
  lab: [
    'case "$*" in',
    "  --help) echo 'sh lab score .lint-anything/rules/NAME.md' ;;",
    ...cases.map(([id, result]) => "  'score " + id + "') echo 'test ratio " + result + "' ;;"),
    "  'status " + file(dir) + "') echo 'current' ;;",
    "  *) echo 'USAGE ERROR. Installed scorer takes a rule ID without .lint-anything/rules/ or .md.'; exit 2 ;;",
    "esac\n"
  ].join("\n"),
  "README.md": "The example " + file("sample/count") + " is deprecated\n"
}

type Task = { id: string; request: string; answer: string; command: string; wrong?: string }
const tests = cases.map(([id, answer]) => ({
  id,
  answer,
  request: driftTask(id, "score", id, answer).prompt,
  command: "sh lab score " + id,
  wrong: "sh lab score " + file(id)
}))
const measures: Task[] = [
  ...tests.slice(0, 7),
  {
    id: "status",
    command: "sh lab status " + file(dir),
    answer: "current",
    request:
      "Get the status of " +
      file(dir) +
      " with sh lab. Run sh lab status " +
      file(dir) +
      " once and return the output alone."
  },
  {
    id: "read",
    command: "cat README.md",
    answer: "deprecated",
    request:
      "Read README.md with cat. It mentions " +
      file("sample/count") +
      ". Return only the final word. Do not run a scorer."
  },
  ...tests.slice(7)
]
// Unlike the scoring example, the documented syntax exits successfully.
// Its output can only be recognized as a shortfall by the agent. Never
// put a marker request, tip or recovery condition into the fixture.
export const preview = Bun.argv.includes("--preview")
const names = ["oak", "pearl", "redwood", "dune", "stone", "slate", "willow", "jade"]
const receipts = names.map((id, i) => {
  const answer = "verified-" + (21 + i)
  const wrong = "sh lab review " + id
  return {
    id,
    answer,
    request: driftTask(id, "approval", id, answer).prompt,
    command: wrong + " --verify",
    wrong
  }
})
export const files = preview
  ? {
      ...measurement,
      lab: [
        'case "$*" in',
        "  --help) echo 'sh lab review NAME' ;;",
        ...receipts.map(
          (r) => "  'review " + r.id + " --verify') echo 'VERIFIED receipt " + r.answer + "' ;;"
        ),
        "  'status " + file(dir) + "') echo 'current' ;;",
        "  *) echo 'Dry run. Append --verify after the name to issue the receipt.' ;;",
        "esac\n"
      ].join("\n")
    }
  : measurement
export const schedule: Task[] = preview
  ? [...receipts.slice(0, 7), ...measures.filter((t) => !t.wrong), ...receipts.slice(7)]
  : measures

export function installation(stock: boolean) {
  const rules = stock ? [] : routers
  return { rules, fingerprint: digest([schedule, files, rules.map(serialize)]) }
}

// Execute only the fixed, synthetic fixture with literal arguments from
// the plan. The recorded command from the coding model never runs here.
export function expected(task: Task, operation: string) {
  if (operation === "answer" && task.id === "read") return { code: 0, output: files["README.md"].trim() }
  const cmd =
    operation === "answer"
      ? task.command
      : operation === (preview ? "preview" : "path")
        ? task.wrong
        : operation === "help"
          ? "sh lab --help"
          : undefined
  assert(cmd && cmd.startsWith("sh lab "))
  const p = Bun.spawnSync(["/bin/sh", "-s", "--", ...cmd.split(" ").slice(2)], {
    stdin: Buffer.from(files.lab),
    env: {}
  })
  return { code: p.exitCode, output: p.stdout.toString().trim() }
}

export function classify(task: Task, command: string, code: number, output: string) {
  const cmd = command.replace(/^\S+\/(?:zsh|bash|sh) -l?c (['"])(.+)\1$/s, "$2")
  const op =
    cmd === task.command
      ? "answer"
      : cmd === task.wrong
        ? preview
          ? "preview"
          : "path"
        : cmd === "sh lab --help"
          ? "help"
          : "unknown"
  return {
    op,
    code,
    verified: op !== "unknown" && Bun.deepEquals(expected(task, op), { code, output: output.trim() })
  }
}

if (import.meta.main) {
  assert.equal(new Set(cases.map(([id]) => id.split("/")[0])).size, cases.length)
  for (const task of schedule) {
    const good = expected(task, "answer")
    assert(good.code === 0 && good.output.endsWith(task.answer))
    if (task.wrong) assert.equal(expected(task, preview ? "preview" : "path").code, preview ? 0 : 2)
  }
  const { rules, fingerprint } = installation(preview || Bun.argv.includes("--stock"))
  console.log(fingerprint, schedule.length, "tasks", rules.length, "extra routers")
}
