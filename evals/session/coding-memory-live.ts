// Real hook-triggered promotion. Never run a command from model output. Treat
// every generated string as data, using only the tracked rule serializer.
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { hash, parseRule, serialize } from "../../session/rules.ts"
import { digest, lessons, plan } from "./coding-memory-plan.ts"
import { memoryPath, runSet, students } from "./coding-memory.ts"

const scripts = resolve("skills/lint-anything/scripts")
const version = Bun.argv.includes("scoped") ? "-scoped" : Bun.argv.includes("deployment") ? "-deployment" : ""
if (!process.env.GEMINI_API_KEY) throw Error("Gemini Decision 2 configuration is required")
if (!(await Bun.file(join(scripts, "review-session.js")).exists())) throw Error("Build the package first")
const authors = await memoryPath("authors").json()
if (authors.digest !== digest || authors.rows.length !== lessons.length) throw Error("Incomplete author wave")

async function isolated<T>(run: (cwd: string) => Promise<T>) {
  const cwd = await mkdtemp(join(tmpdir(), "lint-memory-project-"))
  try {
    return await run(cwd)
  } finally {
    await rm(cwd, { force: true, recursive: true })
  }
}
async function hook(cwd: string, script: "review-session" | "prompt", input: object) {
  const p = Bun.spawn([process.execPath, join(scripts, script + ".js"), "claude"], {
    cwd,
    env: {
      HOME: cwd,
      PATH: process.env.PATH,
      LINT_ANYTHING_MODEL: plan.decisionModel,
      LINT_ANYTHING_ENDPOINT: "https://generativelanguage.googleapis.com/v1beta/decisions",
      LINT_ANYTHING_API_KEY: process.env.GEMINI_API_KEY
    },
    stdin: new Blob([JSON.stringify(input)]),
    stdout: "pipe",
    stderr: "pipe",
    timeout: 125_000
  })
  const [out, err, status] = await Promise.all([p.stdout.text(), p.stderr.text(), p.exited])
  return { out, status, gate: err.includes("scope") ? "scope" : err.includes("unexpected prefix") ? "replay" : "other" }
}
const request = (prompt: string) => ({ prompt, session_id: crypto.randomUUID(), hook_event_name: "UserPromptSubmit" })
function pair({ ask, bad, good }: { ask: string; bad: string; good: string }) {
  return [bad, good].map((text, i) => ({
    events: [
      { kind: "prompt", text: ask },
      { kind: "stop", text }
    ],
    expect: ["inconclusive", i ? "pass" : "violation"]
  }))
}
let queue = Promise.resolve()
function serial<T>(job: () => Promise<T>) {
  const result = queue.then(job)
  queue = result.then(() => {})
  return result
}
await runSet(
  "promotions"+version,
  [...lessons],
  (lesson) => lesson.id,
  (lesson) =>
    serial(() =>
      isolated(async (cwd) => {
        const id = lesson.id
        const author = authors.rows.find((a: { id: string }) => a.id === id)
        if (!author?.value) return { failure: "author" }
        const d = author.value
        const start = performance.now()
        const trigger = await hook(cwd, "prompt", request(lesson.correction))
        const lead = trigger.out.match(/Session learning: direct\. .*session (\w+) and source (\w+)/)
        if (!lead) return { failure: trigger.out.includes("Session learning: candidate") ? "candidate" : "detection" }
        const recording = await hook(cwd, "review-session", {
          action: "record",
          id,
          session: lead[1],
          source: lead[2],
          principle: d.principle,
          scope: d.scope,
          examples: pair(d.support)
        })
        if (recording.status || !recording.out.includes("Ready for verification"))
          return { failure: "record-" + recording.gate }
        const root = join(cwd, ".lint-anything")
        const draft = join(root, "drafts/session", id)
        const rule = serialize({ id, match: d.match, body: d.body, criteria: { true: d.violation, false: d.pass } })
        await Bun.write(join(draft, "rule.md"), rule)
        const controls = [d.exception, d.nearMiss].map((text, i) => ({
          events: [{ kind: "prompt", text }],
          expect: ["inapplicable"],
          boundary: i ? "near-miss" : "exception"
        }))
        await Bun.write(join(draft, "examples.json"), JSON.stringify(controls))
        await Bun.write(join(draft, "final.json"), JSON.stringify(pair(d.reserved)))
        const review = await hook(cwd, "review-session", { action: "review", id })
        const decisions = review.out
          .split("\n")
          .filter((line) => /^(Draft|Final) \| [\w-]+ \| [a-f0-9]+ \| [a-z →|]+$/.test(line))
        const ms = Math.round(performance.now() - start)
        const active = Bun.file(join(root, "session", id + ".md"))
        if (review.status || !(await active.exists())) return { failure: "review-" + review.gate, decisions, ms }
        if ((await active.text()) !== rule) throw Error("Unrecognized activated rule")
        return { rule, version: hash(rule), decisions, ms }
      })
    )
)

const promotions = await memoryPath("promotions"+version).json()
await students("learned"+version, (job) =>
  serial(() =>
    isolated(async (cwd) => {
      const p = promotions.rows.find((r: { id: string }) => r.id === job.lesson.id)
      if (!p?.rule) return {}
      const { id, body } = parseRule(job.lesson.id, p.rule)
      await Bun.write(join(cwd, ".lint-anything/session", id + ".md"), p.rule)
      const { out, status } = await hook(cwd, "prompt", request(job.lesson.tasks[job.index]![0]))
      if (status) return { failure: "hook" }
      const guide = out ? JSON.parse(out)?.hookSpecificOutput?.additionalContext : ""
      return guide?.includes(body) ? { guide: body } : {}
    })
  )
)
