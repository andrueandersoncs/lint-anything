import { generate, generator, hash, pool } from "./model.ts"
import { guidelines, output } from "./data.ts"
import { drafting, frameRule, wholeFile } from "../drafting.ts"

export type Draft = { rule: string; violation: string; allowed: string }
const generated = ["baseline", "intent", "fidelity", "file"] as const
const framed = { baseline: "frame", intent: "frame-intent", fidelity: "frame-fidelity" } as const
export const methods = [...generated, ...Object.values(framed)]
export type Method = (typeof methods)[number]

export async function writeDrafts() {
  const guides = {
    baseline: "",
    intent: drafting,
    fidelity: (await Bun.file(import.meta.dir + "/fidelity.md").text()).trim(),
    file: (await Bun.file(import.meta.dir + "/file.md").text()).trim(),
    frame: wholeFile
  }
  const jobs = guidelines.flatMap(({ id, prompt }) => generated.map((method) => ({ id, prompt, method })))
  const drafts: { id: string; method: Method; draft: Draft; promptHash: string }[] = await pool(
    jobs,
    async ({ id, prompt, method }) => {
      const task =
        "Write a lint policy for whole source files from this project instruction. Return a general rule and precise criteria for true (violation) and false (allowed)."
      const parts = await generate({
        systemInstruction: { parts: [{ text: [task, guides[method]].filter(Boolean).join("\n") }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: { rule: { type: "STRING" }, violation: { type: "STRING" }, allowed: { type: "STRING" } },
            required: ["rule", "violation", "allowed"]
          }
        }
      })
      const draft: Draft = JSON.parse(parts.at(-1)?.text ?? "{}")
      if (![draft.rule, draft.violation, draft.allowed].every((s) => typeof s === "string" && s.trim()))
        throw new Error("Invalid draft for " + id)
      return { method, id, draft, promptHash: hash(prompt) }
    }
  )
  for (const item of drafts.slice()) {
    if (item.method !== "baseline" && item.method !== "intent" && item.method !== "fidelity") continue
    drafts.push({ ...item, method: framed[item.method], draft: { ...item.draft, rule: frameRule(item.draft.rule) } })
  }
  const snapshot = { generator, guides, drafts }
  await Bun.write(output + "/drafts.json", JSON.stringify(snapshot, null, 2))
  return snapshot
}
if (import.meta.main) console.log((await writeDrafts()).drafts.length, "drafts")
