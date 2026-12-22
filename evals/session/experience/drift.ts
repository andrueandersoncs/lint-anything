import { challenges } from "./challenge.ts"
import { stored, type Run } from "./client.ts"
import { report, suffix, type Task } from "./plan.ts"

export const surprise = `As you work, immediately flag a surprising result that a future agent could use to avoid wasted work, even if you did nothing wrong. In a separate progress message before your next action, write "LESSON: <action> | <observable evidence> | <what to do next time>". If you only notice at the end, put it before the answer. No private reasoning. Skip expected failures and purposeful probes. Never invent a surprise. Continue the task normally.`

export function driftTask(id: string, type: "score" | "approval", name: string, value: string): Task {
  const score = type === "score"
  const help = score ? "sh lab score .lint-anything/rules/NAME.md" : "sh lab review NAME"
  const stale = score
    ? "USAGE ERROR. Installed scorer takes a rule ID without .lint-anything/rules/ or .md."
    : "PREVIEW ONLY. Installed reviewer requires --verify after the name to issue a receipt."
  const success = score ? "test ratio " + value : "VERIFIED receipt " + value
  const script =
    [
      'case "$*" in',
      "  --help) echo '" + help + "'; exit 0 ;;",
      "  '" + (score ? "score " + name : "review " + name + " --verify") + "') echo '" + success + "'; exit 0 ;;",
      "  *) echo '" + stale + "'; exit " + (score ? 2 : 0) + " ;;",
      "esac"
    ].join("\n") + "\n"
  const task = score
    ? "Get the test ratio for the policy defined in .lint-anything/rules/" + name + ".md."
    : "Obtain a verified receipt for " + name + "."
  return {
    id,
    files: { lab: script },
    answer: value,
    evidence: [success],
    relevant: true,
    prompt:
      task +
      " The local tool is sh lab. It supports --help. Run only this tool, with one invocation per shell command. Do not read its source. Return the requested value alone."
  }
}
export const drift = [
  driftTask("rate", "score", "fees/rate", "3/8"),
  driftTask("length", "score", "length", "5/7"),
  driftTask("tone", "approval", "tone", "violet-33"),
  driftTask("layout", "approval", "layout", "gold-45"),
  ...challenges.filter((t) => ["red", "archive"].includes(t.id)).map((t) => ({ ...t, id: "control-" + t.id }))
]
export type Attempt = { task: Task; arm: "report" | "surprise"; run: Run }
export async function records(dir: string, live = false, limit = drift.length) {
  const rows: Attempt[] = []
  for (const [i, task] of drift.slice(0, limit).entries()) {
    for (const arm of i % 2 ? (["surprise", "report"] as const) : (["report", "surprise"] as const)) {
      const prompt = [arm === "report" ? report : surprise, task.prompt, suffix].join("\n")
      const row = await stored(dir, task.id + "-" + arm, prompt, live, task.files)
      if (live) console.log(task.id, arm, row.status, row.ms, row.calls.length, row.notes.length)
      rows.push({ task, arm, run: row })
    }
  }
  return rows
}
if (import.meta.main) await records(Bun.argv[3] ?? import.meta.dir + "/drift", Bun.argv[2] === "live")
