// Tokenize the exact requests without regenerating the saved agent choices.
// A tool call is constrained to the same read_file(path) in every mode.
import { generator, hash, pool } from "../drafts/model.ts"
import { directory, request, turns } from "./fixtures.ts"

const model = "models/" + generator
const apiKey = process.env.GEMINI_API_KEY
const count = async (payload: object): Promise<number> => {
  const body = JSON.stringify(payload)
  const file = Bun.file("evals/.cache/learning/count-" + hash(model + "\0" + body) + ".json")
  if (await file.exists()) return file.json()
  if (!apiKey) throw new Error("Set GEMINI_API_KEY for uncached token counts")
  for (let attempt = 0; ; attempt++) {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/" + model + ":countTokens", {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "content-type": "application/json" },
      body
    })
    if (!response.ok) {
      if (attempt < 6 && (response.status === 429 || response.status >= 500)) {
        await Bun.sleep(Math.max(1000 * 2 ** attempt, 1000 * Number(response.headers.get("Retry-After") ?? 0)))
        continue
      }
      throw new Error("Gemini token count failed with HTTP " + response.status)
    }
    const { totalTokens } = (await response.json()) as { totalTokens: number }
    if (!Number.isSafeInteger(totalTokens) || totalTokens <= 0) throw new Error("Missing token count")
    await Bun.write(file, JSON.stringify(totalTokens))
    return totalTokens
  }
}

const input = (req: object) => count({ generateContentRequest: { model, ...req } })
const output = (path: string, action?: string) =>
  count({
    contents: [
      { role: "model", parts: [{ functionCall: { name: "read_file", args: action ? { path, action } : { path } } }] }
    ]
  })

export type Observation = {
  fixedMs: number
  selectiveMs: number
  action: string
  detectorTokens: number
  disabledInput: number
  fixedInput: number
  fixedWithoutAction: number
  selectiveInput: number
  readOutput: number
  fixedOutput: number
}

async function measure(n: number): Promise<Observation> {
  const turn = turns[n]!
  const { fixed, selective, n: index } = await Bun.file(directory + "/hooks/" + n + ".json").json()
  if (index !== n) throw new Error("Wrong turn")
  const fixedRequest = request(turn, fixed.context, true)
  const digest = hash(generator + "\0" + JSON.stringify(fixedRequest))
  const saved = Bun.file("evals/.cache/learning/" + digest + ".json")
  if (await saved.exists()) {
    const parts = (await saved.json()) as { functionCall?: { args: { action: string } } }[]
    if (parts.find((p) => p.functionCall)?.functionCall?.args.action !== turn.fixed)
      throw new Error("Fixed trace mismatch")
  }
  const disabledInput = await input(request(turn, "", false))
  return {
    fixedMs: Math.round(fixed.ms * 100) / 100,
    selectiveMs: Math.round(selective.ms * 100) / 100,
    action: selective.action,
    detectorTokens: selective.tokens,
    disabledInput,
    fixedInput: await input(fixedRequest),
    fixedWithoutAction: await input(request(turn, fixed.context, false)),
    selectiveInput: selective.context ? await input(request(turn, selective.context, false)) : disabledInput,
    readOutput: await output(turn.file.path),
    fixedOutput: await output(turn.file.path, turn.fixed)
  }
}

if (import.meta.main) {
  const rows: Observation[] = []
  const manifest = await Bun.file(directory + "/run.json").json()
  if (manifest.fixtures !== hash(JSON.stringify(turns))) throw new Error("Hook fixtures changed")
  rows.push(...(await pool([...turns.keys()], measure)))
  const failures: { n: number; ms: number | null }[] = []
  for await (const name of new Bun.Glob("failures/*.json").scan(directory)) {
    failures.push(await Bun.file(directory + "/" + name).json())
  }
  failures.sort((a, b) => a.n - b.n)
  const header = JSON.stringify({ hash: hash(JSON.stringify(turns)), failures })
  // Keep one row per message so a comparison can be reviewed without the raw transcripts.
  await Bun.write(
    directory + "/measurements.json",
    header.slice(0, -1) + ',\n"rows":[\n' + rows.map((r) => JSON.stringify(r)).join(",\n") + "\n]}\n"
  )
}
