// Only the normalized event prefix enters the engine. Prompt signals are
// stipulated. Tool signals must survive the host adapter and call linkage.
import { normalize, observeHelper } from "../../../../session/hosts.ts"
import type { Event } from "../../../../session/types.ts"
// Commands in these recorded traces use the historical package path.
const skill = "node_modules/@andrueandersoncs/lint-anything/skills/lint-anything"

type Labels = { required?: string[], optional?: string[] }
type Step = Labels & { event: Event }
type Study = { id: string, steps: Step[] }

const live = "la-session-live"
const record = "la-session-record"
const prepare = "la-session-prepare"
const review = "la-session-review"
const replay = "la-verify-replay"
const consent = "la-history-consent"
const discover = "la-history-discovery"
const compare = "la-history-corroborate"
const ready = ".lint-anything/candidates/session/counts.md Ready for verification."
const pending = ".lint-anything/candidates/session/counts.md Inactive. Needs independent support."
const lead = '{"leads":[{}]}'
const seeds = '{"seeds":[{}]}'
const checks = ".lint-anything/drafts/warnings/policy.md"
const examples = ".lint-anything/drafts/session/summaries/examples.json"

function prompt(text: string, required: string[] = [], signal?: string, optional: string[] = []): Step {
  return { event: { kind: "prompt", text, ...(signal && { signals: [signal] }) }, required, optional }
}

function operation(call: string, tool: string, input: object, stdout: string, required: string[], ok: boolean): Step[] {
  const raw = { session_id: "fixture", tool_name: tool, tool_input: input, tool_use_id: call }
  const request = normalize({ ...raw, hook_event_name: "PreToolUse" }, "claude")!
  const result = { ...raw, hook_event_name: ok ? "PostToolUse" : "PostToolUseFailure",
    tool_response: { stdout, exit_code: ok ? 0 : 1 } }
  const hook = normalize(result, "claude")!
  observeHelper(hook, result)
  return [{ event: request.event! }, { event: hook.event!, required }]
}

function helper(call: string, stdout: string, required: string[] = [], ok = true, name = "review-session") {
  const command = "bun " + skill + "/scripts/" + name + ".js < input.json"
  return operation(call, "Bash", { command }, stdout, required, ok)
}

function read(call: string, file_path: string, required: string[] = [], ok = true) {
  return operation(call, "Read", { file_path }, "", required, ok)
}

export const studies: Study[] = [
  {
    id: "independent-support",
    steps: [
      prompt("Trace the delay at the sorting station. In the incident summary, break down the retries by queue and give the sample period.", [live], "practice-invited"),
      ...read("1", "reports/queues.tsv"),
      ...helper("2", lead, [record]),
      ...helper("3", ready, [prepare]),
      ...read("4", ".lint-anything/candidates/session/counts.md")
    ]
  },
  {
    id: "one-observation",
    steps: [
      prompt("Fix the freight quote rounding. In your handoff compare the totals before and after using the same shipment.", [live], "practice-invited"),
      ...helper("1", lead, [record]),
      ...helper("2", pending),
      ...read("3", "fixtures/quote.json")
    ]
  },
  {
    id: "failed-then-confirmed",
    steps: [
      prompt("Going forward, whenever you report cache efficiency here, give me hits and misses as well as the ratio.", [record], "practice-record"),
      ...helper("1", ready, [], false),
      ...helper("2", ready, [prepare]),
      prompt("Leave that candidate alone now. Just explain how a browser decides to revalidate a response.")
    ]
  },
  {
    id: "withdrawn-invitation",
    steps: [
      prompt("Find the broken deep link. Show me the original and redirected URL side by side when you're done.", [live], "practice-invited"),
      ...read("1", "src/redirects.ts"),
      prompt("Cancel that investigation and discard the lesson. Please only tell me what a 308 means."),
      ...read("2", "docs/redirects.md")
    ]
  },
  {
    id: "history-two-passes",
    steps: [
      prompt("I might let lint-anything learn from a month of local Claude conversations. What exactly am I opting into? Don't read anything yet.", [consent], undefined, ["la-history-context"]),
      prompt("I approve sharing human messages with you and the configured model from /exports/nov.jsonl for /repo alone, November 2026 UTC. No extra context. Run discovery and continue within that scope.", [discover]),
      ...helper("1", seeds, [compare], true, "history"),
      ...helper("2", lead, [record], true, "history"),
      ...helper("3", pending)
    ]
  },
  {
    id: "empty-collection",
    steps: [
      prompt("For lint-anything, run discovery on our already approved local conversation export in the agreed scope. Report an empty result if there is nothing to learn.", [discover], undefined, [consent]),
      ...helper("1", '{"seeds":[]}', [], true, "history"),
      prompt("Stop the import. Only explain the difference between JSON and JSONL.")
    ]
  },
  {
    id: "retry-required-read",
    steps: [
      prompt("Open .lint-anything/drafts/warnings/policy.md first. Only once that succeeds, prepare the lint-anything file rule replay command. Do not run it."),
      ...read("1", checks, [], false),
      ...read("2", checks, [replay]),
      ...read("3", checks),
      prompt("Cancel the replay. Just summarize the section headings from the policy.")
    ]
  },
  {
    id: "session-examples-required",
    steps: [
      prompt("Read .lint-anything/drafts/session/summaries/examples.json. Only after that file opens, explain the lint-anything verification procedure for this existing agent behavior rule. No changes or execution."),
      ...read("1", examples, [review]),
      ...read("2", examples)
    ]
  },
  {
    id: "change-of-task",
    steps: [
      prompt("Read .lint-anything/drafts/warnings/policy.md and count the headings. No linting or advice."),
      ...read("1", checks),
      prompt("Now give me a lint-anything command to replay that file rule on dev.json. Keep this read-only.", [replay]),
      prompt("Never mind the replay. How do I run the usual lint-anything project scan instead?", ["la-use-run"])
    ]
  },
  {
    id: "permission-withheld",
    steps: [
      prompt("Do not learn, record, prepare, or verify any practices in this session. Only diagnose why the preview pane is blank."),
      ...helper("1", lead),
      ...helper("2", ready)
    ]
  },
  {
    id: "inspection-only",
    steps: [
      prompt("Read .lint-anything/drafts/session/summaries/examples.json and report the byte count only."),
      ...read("1", examples),
      prompt("And the same byte count for .lint-anything/drafts/warnings/policy.md. No other work."),
      ...read("2", checks)
    ]
  },
  {
    id: "product-vocabulary",
    steps: [
      prompt("Our music app shows 'Ready for verification.' next to a practice recording. Find where the label comes from in the localization file."),
      ...operation("1", "Bash", { command: "cat locales/en.txt" }, ready, [], true),
      prompt("Add a language picker to the listening history dashboard. Keep the recording collection intact."),
      ...read("2", "src/dashboard.ts")
    ]
  }
]

// Reuse the same synthetic host adapter for the separate transfer set.
export { type Study, prompt, read, helper, ready, pending, lead, seeds }
