// AC 3.1. Only the task scope decision changes. The other learning checks
// still see the entire message. The user and assistant fields stay separate.
import { taskScope } from "../../../../session/discovery.ts"
import { codexPrompt } from "../../../../session/privacy.ts"
import { hash } from "../../../../session/rules.ts"
import { model, url } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import { eligibility } from "../eligibility.ts"
import { variants, score } from "./variants.ts"

const digests = {
  scopes: "71ad631603a5de6cc093177d049b544613a66292e3fb5beb5195753dfd37462a",
  confirm: "65d87a78c40b4f1e05467d57c836359d660e7efde1f19bc902c16fde9a9aec86",
  waivers: "953755c86220c79813fc1a92997e69286ae6035202ed9cd9269abe55300d3ac0",
}
type Sample = { id: string; request: string; selection: string; comment: string; relevant: string; unrelated: string }
const path = (name: string) => import.meta.dir + "/" + name + ".json"
if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const ledger: Record<string, { scores: number[] }> = Object.assign(
  {},
  ...(await Promise.all(
    ["scores", "first-scores", "second-scores", "fields-scores", "guarded-scores"].map((file) =>
      Bun.file(path(file)).json()
    )
  ))
)
const ask = await recorded("annotations/reserve-scores")
const review: typeof ask = (evidence, questions) => {
  const entry = ledger[hash(JSON.stringify({ model, url, evidence, questions }))]
  if (entry && (entry.scores.length !== questions.length || entry.scores.some((p) => !Number.isFinite(p))))
    throw Error("Invalid scores")
  return entry ? Promise.resolve(entry.scores) : ask(evidence, questions)
}
for (const [panel, digest] of Object.entries(digests)) {
  const data = await Bun.file(path(panel)).text()
  if (new Bun.CryptoHasher("sha256").update(data).digest("hex") !== digest) throw Error("Changed panel")
  const samples: Sample[] = JSON.parse(data)
  for (const [name, variant] of Object.entries(variants)) {
    if (panel !== "scopes" && typeof variant !== "boolean") continue
    const rows = []
    for (const { id, request, selection, comment, relevant, unrelated } of samples) {
      const raw =
        "<response-annotations>" +
        JSON.stringify([{ text: selection, annotation: comment }]) +
        "</response-annotations>\n## My request:\n" +
        request
      const input = codexPrompt(raw)
      if (!input?.annotations?.length) throw Error(id)
      for (const [expected, when] of [
        [true, relevant],
        [false, unrelated],
      ] as const) {
        const args = [input.text, when, review, input.annotations] as const
        const before = await taskScope(...args)
        const after = await score(variant, ...args)
        if (before === undefined || after === undefined) throw Error(id)
        rows.push({ id, expected, before, after })
      }
    }
    const target = path(typeof variant === "boolean" ? name + "-" + panel : name)
    if (live && !(await Bun.file(target).exists())) save(target, rows)
    else if (!Bun.deepEquals(rows, await Bun.file(target).json())) throw Error("Decisions changed in " + target)
    const bad = rows.filter((r) => r.after >= 0.8 !== r.expected)
    const gains = rows.filter((r) => r.before >= 0.8 !== r.expected && r.after >= 0.8 === r.expected)
    console.log(
      name,
      panel,
      "errors",
      bad.map((r) => r.id),
      "gains",
      gains.length
    )
    eligibility(name + " on " + panel, !bad.length && gains.length > 0)
  }
}
