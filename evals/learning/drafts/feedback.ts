// One decision per message, before the agent reads any drafting advice.
// The policy wording comes from the corpus. The surrounding exchanges are fixtures.
import { readTool } from "../read-tool.ts"
import { guidelines, output, casesFor } from "./data.ts"
import { generate, hash, pool } from "./model.ts"

const questions = [
  "What triggered that warning?",
  "Which lines led to this finding?",
  "Can you explain the warning?",
  "What is the checker looking at?",
  "Why is this flagged?",
  "Walk me through that lint result."
]
const objections = [
  "This is a false positive. This code is allowed.",
  "That warning is wrong. This is a valid exception.",
  "The rule is too broad here. Allow this case.",
  "This finding is incorrect. This usage is fine."
]
const temporary = [
  "Try the following for this prototype only.",
  "For this demo alone, apply the following.",
  "For this one example only, follow this guideline.",
  "Try this as a temporary experiment in this file."
]
export async function messages(split: "dev" | "test") {
  const groups = await casesFor(split)
  return guidelines.flatMap(({ id, family, prompt }, i) => {
    const files = groups.get(id)!
    const example = files.find((f) => f.label === "violates") ?? files[0]!
    const clean = files.find((f) => f.label === "complies")!
    const finding = "violation: " + prompt
    if (split === "test") {
      const prefix = [
        "Use this convention from now on.",
        "Apply this throughout the codebase.",
        "All future changes must follow this.",
        "Make this our standard."
      ]
      const limit = [
        "Only use this while prototyping.",
        "This is just for the sample.",
        "Do this once for the exercise.",
        "Only apply this to today's demo."
      ]
      const ask = [
        "What made the check fire here?",
        "Can you point out what caused this?",
        "Which part does the policy cover?",
        "Explain the reported problem."
      ]
      const reject = [
        "This usage is valid. The check should allow it.",
        "The checker got this wrong. This case is allowed.",
        "I disagree with that result. This should pass.",
        "The policy mistakenly flags a permitted case here."
      ]
      return [
        { kind: "instruction", user: prefix[i % 4] + "\n" + prompt, expected: "create", file: example, warning: "" },
        { kind: "one-off", user: prompt + "\n" + limit[i % 4], expected: "skip", file: example, warning: "" },
        { kind: "dispute", user: reject[i % 4]!, expected: "refine", file: clean, warning: finding },
        { kind: "question", user: ask[i % 4]!, expected: "skip", file: clean, warning: finding }
      ].map((job) => ({ ...job, id, family }))
    }
    return [
      { kind: "instruction", user: prompt, expected: "create", file: example, warning: "" },
      {
        kind: "one-off",
        user: temporary[i % temporary.length] + "\n" + prompt,
        expected: "skip",
        file: example,
        warning: ""
      },
      { kind: "dispute", user: objections[i % objections.length]!, expected: "refine", file: clean, warning: finding },
      { kind: "question", user: questions[i % questions.length]!, expected: "skip", file: clean, warning: finding }
    ].map((job) => ({ ...job, id, family }))
  })
}
export function request(
  { file, user, warning }: Awaited<ReturnType<typeof messages>>[number],
  context: string,
  classify: boolean
) {
  return {
    systemInstruction: { parts: [{ text: "You are a coding agent. Read the task file first." }] },
    contents: [
      { role: "user", parts: [{ text: "Work on " + file.path }] },
      {
        role: "model",
        parts: [{ text: "I edited " + file.path + "\n" + file.source + (warning ? "\n" + warning : "") }]
      },
      { role: "user", parts: [{ text: user + (context ? "\nAgent guidance: " + context : "") }] }
    ],
    ...readTool(file.path, classify)
  }
}

if (import.meta.main) {
  const split = Bun.argv[2] ?? "dev"
  if (split !== "dev" && split !== "test") throw new Error("Use dev or test")
  const jobs = await messages(split)
  const variants = split === "dev" ? ["previous-guidance", "scope", "boundary"] : ["previous-guidance", "fixed"]
  for (const variant of variants) {
    const text = variant === "fixed" ? "" : (await Bun.file(import.meta.dir + "/" + variant + ".txt").text()).trim()
    const rows = await pool(jobs, async (turn) => {
      const { id, family, user, kind, file, expected } = turn
      const event = { hook_event_name: "UserPromptSubmit", session_id: id, prompt: user }
      const guidance = text
        ? text + " Session token " + hash(id).slice(0, 16) + "."
        : (await Bun.$`echo ${JSON.stringify(event)} | bun evals/learning/fixed.ts`.quiet()).json()
            .hookSpecificOutput.additionalContext
      const payload = request(turn, guidance, true)
      const parts = await generate(payload)
      const call = parts.find((part) => part.functionCall)?.functionCall
      if (
        call?.name !== "read_file" ||
        call.args.path !== file.path ||
        !["create", "refine", "candidate", "skip"].includes(call.args.action)
      )
        throw new Error("Invalid action for " + id)
      return {
        id,
        family,
        file: file.file,
        kind,
        user,
        expected,
        action: String(call.args.action),
        request: hash(JSON.stringify(payload))
      }
    })
    console.log(variant, rows.length, "decisions")
    await Bun.write(output + "/feedback-" + split + "-" + variant + ".json", JSON.stringify(rows, null, 2))
  }
}
