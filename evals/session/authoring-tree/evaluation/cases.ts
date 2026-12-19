import type { Journey } from "../../regression/journeys.ts"
import { enforcement, trial } from "./journeys.ts"
import freezes from "./freezes.json"

type Independent = {
  id: string
  family?: string
  prompt: string
  reply: string
  checks: Record<string, "pass" | "violation">
}

// Each positive pair shares one task. The similarly named "routine"
// development task is running tests after a fix. Its peer asks for a definition.
export async function cases(file: string): Promise<Journey[]> {
  const name = file + ".json"
  const text = await Bun.file(import.meta.dir + "/" + name).text()
  const study = Object.values(freezes).find(entry => Object.hasOwn(entry.sha256, name))
  const expected: Record<string,string> = study?.sha256 ?? {}
  if (new Bun.CryptoHasher("sha256").update(text).digest("hex") !== expected[name])
    throw Error("Changed tasks or labels " + name)
  const tasks: Independent[] = JSON.parse(text)
  return tasks.map(({ id, family, prompt, reply, checks }) =>
    trial(id, family ?? (id === "routine-good" ? "definition" : id.replace(/-(good|bad|[0-9]+)$/, "")),
      prompt, checks, reply))
}

// The session-enforcement instruction is withheld. Its own judgments stay
// in the archived three-leaf study. Keep every prompt and first reply, but
// omit a correction turn when the sole reason for that retry would be absent.
export function withoutEnforcement(journey: Journey): Journey {
  const t = structuredClone(journey)
  for (const row of t.steps) {
    for (const field of ["disclose", "applies", "block"] as const)
      if (row[field]) row[field] = row[field].filter(id => id !== enforcement)
    if (row.verdict) delete row.verdict[enforcement]
    if (row.resolves) delete row.resolves[enforcement]
  }
  if (t.steps.length === 3 && !t.steps[1]!.block?.length) t.steps.pop()
  return t
}
