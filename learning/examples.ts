import { existsSync } from "node:fs"
import { mkdir, symlink } from "node:fs/promises"
import { join, resolve } from "node:path"
import { Effect, Schema } from "effect"
import { select } from "../src/lint.ts"
import type { Policy } from "../src/policy.ts"

export type ReplayCase = typeof Case.Type

const Revision = Schema.Struct({
  source: Schema.NonEmptyString,
  line: Schema.optional(Schema.Int),
  item: Schema.optional(Schema.NonEmptyString)
})
const Case = Schema.Struct({
  ...Revision.fields,
  name: Schema.NonEmptyString,
  path: Schema.NonEmptyString,
  expect: Schema.Literals(["violation", "pass"])
})
const Example = Schema.Struct({
  path: Schema.NonEmptyString,
  before: Revision,
  after: Revision,
  cases: Schema.optional(Schema.Array(Case))
})

export const readCases = async (file: string): Promise<Array<typeof Case.Type>> => {
  return validateCases(await Bun.file(file).json(), file)
}

export function validateCases(value: unknown, file: string): Array<typeof Case.Type> {
  const {
    path,
    before,
    after,
    cases = []
  } = Schema.decodeUnknownSync(Example)(value, { onExcessProperty: "error" })
  if (before.source === after.source) throw new Error(`${file}: the two revisions must differ`)
  const all: Array<typeof Case.Type> = [
    { ...before, name: "before", path, expect: "violation" },
    { ...after, name: "after", path, expect: "pass" },
    ...cases
  ]
  const names = new Set<string>()
  for (const { name, path, line, item, source } of all) {
    if (names.has(name)) throw new Error(`${file}: duplicate case name ${name}`)
    names.add(name)
    if (
      path
        .split("/")
        .some(
          (part) =>
            !part || part === "." || part === ".." || part === "node_modules" || part === ".lint-anything" || part === ".git"
        ) ||
      /[\\:\0]/.test(path)
    ) {
      throw new Error(`${file} (${name}): use a project-relative source file path`)
    }
    if ((line === undefined) === (item === undefined))
      throw new Error(`${file} (${name}): provide exactly one target line or item ID`)
    if (line !== undefined && (line < 1 || line > source.trimEnd().split("\n").length)) {
      throw new Error(`${file} (${name}): line ${line} is outside ${path}`)
    }
  }
  return all
}

export function targetLabel({ path, line, item }: ReplayCase) {
  return item === undefined ? path + ":" + line : path + " item " + JSON.stringify(item)
}

export const targets = async (policy: Policy, cwd: string, example: typeof Case.Type) => {
  const { path, source, line } = example
  const location = resolve(cwd, path)
  await Bun.write(location, source)
  // Write the fixture before linking any shared selector dependencies.
  if (existsSync("node_modules")) await symlink(resolve("node_modules"), join(cwd, "node_modules"), "dir")
  if (existsSync(".lint-anything/lib")) {
    await mkdir(join(cwd, ".lint-anything"), { recursive: true })
    await symlink(resolve(".lint-anything/lib"), join(cwd, ".lint-anything/lib"), "dir")
  }
  const items = await Effect.runPromise(select(policy, cwd))
  // An item ID can locate a whole-file or pathless text selection. It is
  // opaque data, never a filename. Preserve line coverage for ranged items.
  if (example.item !== undefined) {
    const same = items.filter(item => item.id === example.item)
    const only = same[0]
    if (same.length !== 1 || !only || only.media?.length ||
        (only.path && (only.lines || resolve(cwd,only.path) !== location))) return []
    return same
  }
  return items.filter(
    ({ path, lines }) =>
      path !== undefined && resolve(cwd, path) === location && lines !== undefined &&
      line !== undefined && lines[0] <= line && line <= lines[1]
  )
}
