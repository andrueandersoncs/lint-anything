#!/usr/bin/env bun
// Skill helper. Re-run one proposed file policy at the same relative path in two
// disposable directories. Never swap out the user's original or edit their index.
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"
import { Effect, Schema } from "effect"
import { DecisionModel } from "./src/decision-model.ts"
import { decide, defaultThreshold, judge, select } from "./src/lint.ts"
import { parsePolicy, type Policy } from "./src/policy.ts"

const Revision = Schema.Struct({ source: Schema.NonEmptyString, line: Schema.Int })
const Example = Schema.Struct({ path: Schema.NonEmptyString, before: Revision, after: Revision })

const targets = async (policy: Policy, cwd: string, path: string, revision: typeof Revision.Type) => {
  const location = resolve(cwd, path)
  await Bun.write(location, revision.source)
  // Shared selector dependencies, e.g. the bundled select.js. Examples cannot write through these links.
  if (existsSync("node_modules")) await symlink(resolve("node_modules"), join(cwd, "node_modules"), "dir")
  if (existsSync(".lint-anything/lib")) {
    await mkdir(join(cwd, ".lint-anything"), { recursive: true })
    await symlink(resolve(".lint-anything/lib"), join(cwd, ".lint-anything/lib"), "dir")
  }
  const items = await Effect.runPromise(select(policy, cwd))
  const matches = items.filter(({ path, lines }) =>
    path !== undefined && resolve(cwd, path) === location &&
    lines !== undefined && lines[0] <= revision.line && revision.line <= lines[1])
  if (!matches.length) throw new Error(`selector missed ${path}:${revision.line} in ${basename(cwd)} (need path and lines)`)
  return matches
}

async function replay() {
  const [candidate, example, ...extra] = Bun.argv.slice(2)
  if (!candidate || !example || extra.length) throw new Error("usage: bun replay.js <candidate.md> <example.json>")
  const policy = await Effect.runPromise(parsePolicy(candidate, await Bun.file(candidate).text()))
  const { path, before, after } = Schema.decodeUnknownSync(Example)(await Bun.file(example).json())
  if (path.split("/").some((part) => !part || part === "." || part === ".." || part === "node_modules" ||
      part === ".lint-anything" || part === ".git") || /[\\:\0]/.test(path)) {
    throw new Error("use a project-relative source file path")
  }
  for (const { line, source } of [before, after]) {
    if (line < 1 || line > source.trimEnd().split("\n").length) throw new Error(`line ${line} is outside ${path}`)
  }
  if (before.source === after.source) throw new Error("the two revisions must differ")
  const directory = await mkdtemp(join(tmpdir(), "lint-anything-"))
  try {
    const original = await targets(policy, join(directory, "before"), path, before)
    const corrected = await targets(policy, join(directory, "after"), path, after)
    const verdicts = await Effect.runPromise(Effect.gen(function*() {
      // Keep the two versions in separate requests, as they would be in separate runs.
      const check = Effect.fn(function*(items: typeof original) {
        return decide(policy, items, yield* judge(policy, items), defaultThreshold)
          .map((finding) => finding.verdict)
      })
      return { before: yield* check(original), after: yield* check(corrected) }
    }).pipe(Effect.provide(DecisionModel.layer(".lint-anything/cache"))))
    console.log(`before  ${path}:${before.line}  ${verdicts.before.join(", ")}`)
    console.log(`after   ${path}:${after.line}  ${verdicts.after.join(", ")}`)
    if (!verdicts.before.includes("violation") || !verdicts.after.every((v) => v === "pass")) {
      console.error("Expected a violation before and only passes after. Keep the policy as a draft.")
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
