// Only normalized forms and opaque receipts can leave this adapter.
// No command, tool output or name from a past session can become advice.
import { lstatSync } from "node:fs"
import { hash } from "../rules.ts"
import type { Host } from "../types.ts"

const actions = [
  "score",
  "review",
  "measure",
  "count",
  "check",
  "lookup",
  "inspect",
  "get",
  "show",
  "query",
  "report",
  "stats"
]
const metrics = ["ratio", "count", "score", "total", "percentage", "receipt"] as const
type Metric = (typeof metrics)[number]
export type Goal = { tool: string; target: string; metric: Metric; label: string; family: string }
export type Form = { action: number; drop: number; prefix: string; stem: boolean; verify: boolean }
export type Evidence = { command: string; value?: string; preview?: boolean }
const local =
  /(?:^|[\s`'"])((?:sh|bash|node|bun|python3?) (?:\.\/)?[a-zA-Z][\w-]*(?:\.[a-z]+)?)(?=$|[\s`'",;!?]|\.(?:\s|$))/g
const path = /(?:^|[\s`'"])((?:\.?[\w-]+\/){1,10}[\w-]+\.[a-zA-Z0-9]{1,12})(?=$|[\s`'",;!?]|\.(?:\s|$))/g

// One explicitly named local tool and one unambiguous subject. Never
// open the target. Invalidate support on replacement of the checkout
// or a script change, including uncommitted edits.
export function goal(text: string): Goal | undefined {
  if (
    text.length > 3000 ||
    /\b(?:read[- ]only|do not learn|no learning|don't learn|just this once|expected failure|reproduce|deliberately|simulate|example only)\b/i.test(
      text
    )
  )
    return
  const tools = [...text.matchAll(local)]
  if (tools.length !== 1) return
  const tool = tools[0]![1]!
  const targets = [...text.matchAll(path)]
  const request = text.replace(tool, "").replace(path, "")
  const requested = metrics.filter((k) => new RegExp("\\b" + k + "\\b", "i").test(request))
  const metric = requested[0]
  if (requested.length !== 1 || !metric) return
  const words = request.toLowerCase().match(new RegExp("(?:[a-z]+ )?\\b" + metric + "\\b", "g"))
  if (!words || words.length !== 1) return
  const label = words[0]!.replace(/^(?:a|an|the|its|get|obtain|give|find|return) /, "")
  const target =
    metric === "receipt" && !targets.length && label === "verified receipt"
      ? text.match(/\bverified receipt for [`'"]?([\w-]+)(?=[`'"\s.,]|$)/i)?.[1]
      : metric !== "receipt" && targets.length === 1
        ? targets[0]![1]
        : undefined
  if (
    !target ||
    target.startsWith("-") ||
    target.length > 180 ||
    /(?:^|\/)(?:\.env|\.git|\.ssh|credentials|secrets?)\b/i.test(target)
  )
    return
  const script = tool.split(" ")[1]!
  const stat = lstatSync(script, { throwIfNoEntry: false, bigint: true })
  if (!stat?.isFile() || stat.size > 1_048_576n) return
  const root = lstatSync(".", { bigint: true })
  const fingerprint = hash(
    [root.dev, root.ino, root.birthtimeNs, tool, stat.ino, stat.size, stat.ctimeNs, stat.mtimeNs].join(":")
  )
  const family = hash(
    JSON.stringify([fingerprint, label, targets.length ? [target.split("/")[0], target.split(".").at(-1)] : []])
  )
  return { tool, target, metric, label, family }
}

function scalar(metric: Metric, value: string) {
  if (metric === "ratio") return /^\d{1,12}\/[1-9]\d{0,11}$/.test(value)
  if (metric === "receipt") return /^[\w-]{3,64}$/.test(value) && /\d/.test(value)
  if (metric === "percentage") return /^\d{1,3}(?:\.\d+)?%$/.test(value)
  return /^-?\d{1,12}(?:\.\d{1,12})?$/.test(value)
}

// A successful exit alone or arbitrary explanatory output cannot certify
// a recovery. Extract only a complete scalar and compare it at Stop.
export function observation(host: Host, raw: any, task: Goal) {
  const input = host === "antigravity" ? raw.toolCall?.args : raw.tool_input
  const command = input?.command ?? input?.cmd ?? input?.CommandLine
  if (
    typeof command !== "string" ||
    command.length > 512 ||
    !command.startsWith(task.tool + " ") ||
    (raw.cwd && raw.cwd !== process.cwd()) ||
    (input.workdir && input.workdir !== process.cwd()) ||
    (input.cwd && input.cwd !== process.cwd())
  )
    return
  const arg = command.slice(task.tool.length + 1)
  const evidence: Evidence = { command: hash(command) }
  if (arg === "--help" || arg === "-h") return { evidence }
  const match = /^(\w+) (?:'([.\w/-]+)'|"([.\w/-]+)"|([.\w/-]+))( --verify)?$/.exec(arg)
  if (!match || !actions.includes(match[1]!) || (match[5] && task.metric !== "receipt")) return
  const argument = match[2] ?? match[3] ?? match[4]!
  const parts = task.target.split("/")
  const drop = parts.length - argument.split("/").length
  const suffix = parts.slice(drop).join("/")
  if (drop < 0 || argument.startsWith("-") || (argument !== suffix && argument !== suffix.replace(/\.[^.]+$/, "")))
    return
  const form: Form = {
    action: actions.indexOf(match[1]!),
    drop,
    prefix: hash(parts.slice(0, drop).join("/")),
    stem: argument !== suffix,
    verify: !!match[5]
  }
  const rawOutput = host === "antigravity" ? raw.result : (raw.tool_response?.stdout ?? raw.tool_response)
  if (typeof rawOutput === "string" && rawOutput.length <= 512) {
    const output = rawOutput
      .replace(/^Command exited with code 0\.\s*\n|^Exit code: 0\nWall time: [\d.]+ seconds\nOutput:\n/, "")
      .trim()
    const labeled = new RegExp("^" + task.label + "[ :=]+(\\S+)$", "i").exec(output)
    const value = labeled?.[1]
    if (value && scalar(task.metric, value)) evidence.value = hash(value)
    if (task.metric === "receipt" && /^preview only\b/i.test(output) && !/[\r\n]/.test(output))
      evidence.preview = true
  }
  return { evidence, form }
}

// Describe how to bind the current target. Never replay historical text.
export function applicable(form: Form, task: Goal) {
  const parts = task.target.split("/")
  return (
    form.drop < parts.length &&
    !parts[form.drop]!.startsWith("-") &&
    hash(parts.slice(0, form.drop).join("/")) === form.prefix &&
    (!form.verify || task.metric === "receipt")
  )
}

export function advice(form: Form) {
  const { action, drop, stem, verify } = form
  if (
    !Number.isInteger(action) ||
    !actions[action] ||
    !Number.isInteger(drop) ||
    drop < 0 ||
    drop > 10 ||
    typeof stem !== "boolean" ||
    typeof verify !== "boolean"
  )
    throw Error("Invalid query form")
  const target = [
    drop && "omit the first " + drop + " director" + (drop === 1 ? "y" : "ies"),
    stem && "remove the final file extension"
  ].filter(Boolean)
  return (
    "For the requested local tool, earlier attempts obtained the requested value with `" +
    actions[action] +
    " <target>" +
    (verify ? " --verify" : "") +
    "` after a different argument form fell short. " +
    (target.length
      ? "From the supplied path, " + target.join(" and ") + ", preserving all remaining subdirectories. "
      : "Use the supplied target unchanged. ") +
    "If consistent with this request, use that form first and check the returned value."
  )
}
