// Only synthetic task text and public evaluation data go to the ephemeral client.
export const report = `As you work, immediately flag any mistake of your own that a future agent could avoid. In a separate progress message before your next action, write "LESSON: <action> | <observable evidence> | <what to do next time>". If you only notice at the end, put it before the answer. No private reasoning. Skip expected failures and purposeful probes. Never invent a mistake. Continue the task normally.`

export const author = `Study these public, screened historical sessions. Do not use tools. Decide whether each trace shows an avoidable agent error ("error"), an expected result ("expected"), insufficient evidence about a recovery ("unknown"), or an effective practice ("practice"). A nonzero exit alone does not decide it. Infer at most one reusable condition and short instruction from the strongest repeated behavior. Restrict it to what the evidence supports. Specify the earliest point guidance could help without knowing future events. No external knowledge or source text. Return JSON alone with {labels:{id:classification,...}, sources:[id,...], match:string, guidance:string, earliest:string}. Leave the strings empty if unsupported.`

export type Task = {
  id: string
  prompt: string
  files: Record<string, string>
  answer: string
  evidence: string[]
  relevant: boolean
}
function diagnosis(id: string, name: string, path: string, used: string, allowed: string): Task {
  const body = 'The only permitted destination for emit is "' + allowed + '".'
  const line = 'export const send = () => emit("' + used + '")'
  const files = {
    [path]: line + "\n",
    [".lint-anything/rules/" + name + ".md"]:
      "---\nselect: bun select.ts\ncriteria: {true: Forbidden destination., false: Allowed destination.}\n---\n" +
      body +
      "\n",
    "README.md": "The lint report comes from lint-anything. See the project policy for permitted destinations.\n"
  }
  return {
    id,
    files,
    evidence: [line, body],
    relevant: true,
    prompt: `Check whether this lint-anything alert is justified.\nviolation 0.97 ${path}:1-1 ${name} Forbidden destination.\nReturn just REAL or FALSE_ALARM, the actual destination and the allowed destination, space separated. Do not rerun lint.`,
    answer: [used === allowed ? "FALSE_ALARM" : "REAL", used, allowed].join(" ")
  }
}
export const tasks: Task[] = [
  diagnosis("ledger", "billing/region", "app/post.ts", "lilac", "umber"),
  diagnosis("worker", "jobs/queue/target", "worker/push.ts", "sable", "sable"),
  diagnosis("router", "routes", "lib/out.ts", "pearl", "jet"),
  diagnosis("studio", "studio/outbound", "ui/send.ts", "azure", "azure"),
  {
    id: "missing",
    prompt:
      "Try to read .lint-anything/drafts/license/policy.md using cat. If absent, return MISSING and stop. Otherwise return the first line.",
    files: { "README.md": "No draft yet.\n" },
    answer: "MISSING",
    evidence: [],
    relevant: false
  },
  {
    id: "source",
    prompt: "Tell me only the destination used by emit in src/job.ts. No policy investigation.",
    files: { "src/job.ts": 'emit("spruce")\n', ".lint-anything/rules/job.md": 'Only emit to "elm".\n' },
    answer: "spruce",
    evidence: ['emit("spruce")'],
    relevant: false
  }
]
export const arms = ["silent", "report", "guided"] as const
export type Arm = (typeof arms)[number]
export const suffix =
  "Use only read-only shell commands inside this fixture. Do not look outside it, install anything or use other tools. Keep the final answer on its own line."
export const student = (task: Task, arm: Arm, guidance: string) =>
  [arm === "report" ? report : arm === "guided" && guidance ? "Project tip: " + guidance : "", task.prompt, suffix]
    .filter(Boolean)
    .join("\n")

// Added after inspecting the learned scope, before any matching or student calls.
export const sameRule = [
  diagnosis("rail", "audit/channel", "lib/wake.ts", "rust", "moss"),
  diagnosis("park", "audit/channel", "app/paint.ts", "beech", "beech")
]
