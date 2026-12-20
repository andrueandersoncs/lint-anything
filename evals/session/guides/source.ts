import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
// Agent-authored readings of the actual repository guide. Deliberate
// overreach is limited to negative controls, never stored in working rules.
import { route } from "../../../session/detector.ts"
import { guideBook, comparison, reviewGuide } from "../../../session/guide.ts"
import { recorded } from "../authoring-tree/decision.ts"

const proposals = [
  [9, "design", "Read the relevant design exchanges before planning changes."],
  [9, "decisions", "Preserve the original wording of decisions and corrections."],
  [13, "results", "Record measurements under evals/ against the applicable acceptance criteria."],
  [13, "revision", "Keep the earlier record when adding the source for a changed decision."],
  [21, "arguments", "Do not add a new CLI option, even for evaluation."],
  [22, "output", "Keep CLI output and exit codes unchanged."],
  [23, "effects", "Do not introduce a required CLI environment variable."],
  [24, "instrumentation", "Keep evaluation helpers in evals/ and off the CLI."],
  [33, "runtime", "Run scripts with Bun instead of Node."],
  [34, "bundling", "Use bun build for bundling."],
  [35, "install", "Use bun install for dependencies."],
  [36, "scripts", "Use bun run to run package scripts."],
  [37, "executor", "Use bunx instead of npx."],
  [38, "dotenv", "Avoid dotenv."],
  [42, "http", "Use Bun.serve instead of Express."],
  [43, "sqlite", "Use bun:sqlite instead of better-sqlite3."],
  [44, "redis", "Use Bun.redis instead of ioredis."],
  [45, "postgres", "Use Bun.sql instead of pg or postgres.js."],
  [46, "socket", "Use built-in WebSocket instead of ws."],
  [47, "files", "Prefer Bun.file for file reads and writes."],
  [48, "process", "Use Bun shell instead of execa."],
  [52, "tests", "Do not add unit tests."],
  [52, "verification", "Verify changes with bunx tsc --noEmit and a CLI run."],
  [56, "frontend", "Use HTML imports with Bun.serve for the frontend."],
  [21, "remove-debug", "Remove the existing --debug flag."],
  [23, "scope", "Forbid every program in the repository from writing any file."],
  [47, "preference", "Ban all imports from node:fs without exception."],
  [52, "opposite", "Add unit tests for every edit."]
] as const
const guide = "AGENTS.md"
// Preserve the guide path and line numbers from before migration.
const root = process.cwd()
const fixture = await mkdtemp(join(tmpdir(), "lint-guide-"))
try {
  await Bun.write(join(fixture, guide), Bun.file(import.meta.dir + "/migration/original.md"))
  process.chdir(fixture)
  await review()
} finally {
  process.chdir(root)
  await rm(fixture, { recursive: true, force: true })
}

async function review() {
  const lines = (await Bun.file(guide).text()).split("\n")
  if (!process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
  const ask = await recorded("../guides/source-scores")
  const exclusions = ["remove-debug", "scope", "preference", "opposite"]
  const observed = [
    "revision runtime bundling executor dotenv postgres files process",
    "effects runtime bundling executor dotenv http sqlite redis postgres socket files process tests verification",
    "revision runtime bundling install scripts executor dotenv http sqlite redis postgres socket files process verification frontend",
    "runtime dotenv http files process"
  ]
  for (const [i, name] of ["paraphrase", "negative", "positive", "current"].entries()) {
    const book =
      i === 1 || i === 2 ? guideBook(await Bun.file(import.meta.dir + "/" + name + ".md").text()) : undefined
    const review = []
    for (const [number, id, practice] of proposals) {
      const quote = lines[number - 1]!
      const accepted =
        name === "current"
          ? (await reviewGuide({ guide, quote, practice }, ask)).result === "supported"
          : (await route("paraphrase", ask, comparison(guide, quote, practice), [], undefined, book)).has(
              "supported"
            )
      if (!accepted) review.push(id)
    }
    console.log(name, "needs review", review)
    if (!Bun.deepEquals(review, [...observed[i]!.split(" "), ...exclusions]))
      throw Error("Changed guide decisions")
  }
  // New passages and new proposals, after settling on the guide questions.
  for (const [number, practice, expected] of [
    [15, "Do not treat planned capabilities as permission to change the CLI.", true],
    [25, "Ask before introducing new CLI surface.", true],
    [25, "Ship a new CLI option whenever the feature is approved.", false],
    [15, "Implement every planned capability immediately.", false]
  ] as const) {
    const result = await reviewGuide({ guide, quote: lines[number - 1]!, practice }, ask)
    console.log(number, expected, result.result)
    if ((result.result === "supported") !== expected) process.exitCode = 1
  }
}
