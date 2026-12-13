#!/usr/bin/env bun
// Skill helper. Exercise a draft on the correction and its boundary cases.
// Each revision gets an isolated checkout of one file, even when paths repeat.
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { Effect, Schema } from "effect"
import { DecisionModel } from "./src/decision-model.ts"
import type { Item } from "./src/item.ts"
import { decide, defaultThreshold, judge, select } from "./src/lint.ts"
import { parsePolicy, type Policy } from "./src/policy.ts"

const Revision = Schema.Struct({ source: Schema.NonEmptyString, line: Schema.Int })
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

const readCases = async (file: string): Promise<Array<typeof Case.Type>> => {
  const { path, before, after, cases = [] } = Schema.decodeUnknownSync(Example)(
    await Bun.file(file).json(), { onExcessProperty: "error" }
  )
  if (before.source === after.source) throw new Error(`${file}: the two revisions must differ`)
  const all: Array<typeof Case.Type> = [
    { ...before, name: "before", path, expect: "violation" },
    { ...after, name: "after", path, expect: "pass" },
    ...cases
  ]
  const names = new Set<string>()
  for (const { name, path, line, source } of all) {
    if (names.has(name)) throw new Error(`${file}: duplicate case name ${name}`)
    names.add(name)
    if (path.split("/").some((part) => !part || part === "." || part === ".." || part === "node_modules" ||
        part === ".lint-anything" || part === ".git") || /[\\:\0]/.test(path)) {
      throw new Error(`${file} (${name}): use a project-relative source file path`)
    }
    if (line < 1 || line > source.trimEnd().split("\n").length) {
      throw new Error(`${file} (${name}): line ${line} is outside ${path}`)
    }
  }
  return all
}

const targets = async (policy: Policy, cwd: string, example: typeof Case.Type) => {
  const { path, source, line, name } = example
  const location = resolve(cwd, path)
  await Bun.write(location, source)
  // Write the fixture before linking any shared selector dependencies.
  if (existsSync("node_modules")) await symlink(resolve("node_modules"), join(cwd, "node_modules"), "dir")
  if (existsSync(".lint-anything/lib")) {
    await mkdir(join(cwd, ".lint-anything"), { recursive: true })
    await symlink(resolve(".lint-anything/lib"), join(cwd, ".lint-anything/lib"), "dir")
  }
  const items = await Effect.runPromise(select(policy, cwd))
  const matches = items.filter(({ path, lines }) =>
    path !== undefined && resolve(cwd, path) === location &&
    lines !== undefined && lines[0] <= line && line <= lines[1])
  if (!matches.length) throw new Error(`selector missed ${path}:${line} in ${name} (need path and lines)`)
  return matches
}

async function replay() {
  const [candidate, ...files] = Bun.argv.slice(2)
  if (!candidate || !files.length) throw new Error("usage: bun replay.js <candidate.md> <example.json> [more.json ...]")
  const policy = await Effect.runPromise(parsePolicy(candidate, await Bun.file(candidate).text()))
  const suites = await Promise.all(files.map(readCases))
  const directory = await mkdtemp(join(tmpdir(), "lint-anything-"))
  try {
    // Validate coverage everywhere before spending any requests. Never count an
    // unselected negative as a pass or show the model a case's expected answer.
    const checks: Array<typeof Case.Type & { items: ReadonlyArray<Item> }> = []
    for (const [i, suite] of suites.entries()) {
      for (const example of suite) {
        const name = files.length === 1 ? example.name : `${files[i]} (${example.name})`
        const items = await targets(policy, join(directory, String(checks.length)), { ...example, name })
        checks.push({ ...example, name, items })
      }
    }
    let caught = 0, passed = 0
    await Effect.runPromise(Effect.gen(function*() {
      // Keep revisions in separate requests as they would be in separate runs.
      for (const { name, path, line, expect, items } of checks) {
        const answers = yield* judge(policy, items)
        const verdicts = decide(policy, items, answers, defaultThreshold).map((finding) => finding.verdict)
        const ok = expect === "violation" ? verdicts.includes("violation") : verdicts.every((v) => v === "pass")
        console.log(`${name}  ${path}:${line}  ${verdicts.join(", ")}${ok ? "" : `  expected ${expect}`}`)
        if (ok && expect === "violation") caught++
        if (ok && expect === "pass") passed++
      }
    }).pipe(Effect.provide(DecisionModel.layer(".lint-anything/cache"))))
    const violations = checks.filter((c) => c.expect === "violation").length
    if (checks.length > 2) {
      console.log(`Caught ${caught}/${violations} violations. Passed ${passed}/${checks.length - violations} allowed cases.`)
    }
    if (caught + passed !== checks.length) {
      console.error("Some verdicts disagree with the examples. Keep the policy as a draft.")
      process.exitCode = 1
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

replay().catch((error) => {
  console.error("error:", error.message)
  process.exitCode = 2
})
