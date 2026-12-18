import { constants } from "node:fs"
import { copyFile, mkdir, readdir } from "node:fs/promises"
import { join } from "node:path"
import { parseRule, validate } from "../../../../session/rules.ts"

const source = join(import.meta.dir, "rules")

export async function corpus() {
  const files = (await readdir(source)).filter(name => name.endsWith(".md")).sort()
  const rules = await Promise.all(files.map(async name =>
    parseRule(name.slice(0, -3), await Bun.file(join(source, name)).text())))
  validate(rules)
  return rules
}

// Only used with disposable trial projects. Never replace an existing rule.
export async function install(root: string) {
  const rules = await corpus()
  const target = join(root, ".lint-anything/session")
  await mkdir(target, { recursive: true })
  for (const { id } of rules) {
    await copyFile(join(source, id + ".md"), join(target, id + ".md"), constants.COPYFILE_EXCL)
  }
}
