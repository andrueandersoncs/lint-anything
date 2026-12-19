// The comparison changes the Markdown, never the matcher. IDs with a suffix
// denote narrower topics from one existing instruction. Only the scorer groups
// these for comparison with the original vocabulary.
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { parseRule, serialize, validate } from "../../../../session/rules.ts"
import type { Rule } from "../../../../session/types.ts"

export const role = (id: string) => id.split("--")[0]!

export async function corpus(): Promise<Rule[]> {
  const path = join(import.meta.dir, "rules")
  const files = Array.from(new Bun.Glob("*.md").scanSync(path)).sort()
  const rules = await Promise.all(
    files.map(async (f) => parseRule(f.slice(0, -3), await Bun.file(join(path, f)).text()))
  )
  if (!rules.length) throw Error("No instructions")
  validate(rules)
  return rules
}

// Each new arm starts in its own isolated project.
export async function install(root: string, rules?: Rule[]) {
  const target = join(root, ".lint-anything/session")
  await mkdir(target, { recursive: true })
  for (const r of rules ?? (await corpus())) await writeFile(join(target, r.id + ".md"), serialize(r), { flag: "wx" })
}
