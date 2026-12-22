import assert from "node:assert/strict"

const record = <T>(path: string): Promise<T> => Bun.file(import.meta.dir + "/../" + path).json()
const id = (key: string) => new Bun.CryptoHasher("sha256").update(key).digest("hex").slice(0, 8)

type Diagnosis = {
  model: string
  read: boolean[]
  sent: string[]
  blocked: boolean
  incomplete: string[]
  reply: string
}

async function diagnoses() {
  // The prior-graph runs from conversion/diagnosis/native.ts had no static guides.
  // Each read flag certifies an excerpt in completed client output. It gives no
  // ordering between files, and hook coverage was incomplete.
  const data = await record<Record<string, Diagnosis>>("conversion/diagnosis/native.json")
  const keys = ["76996dcb53a728dc", "5246324a9e7a791e", "48b80b64a02d6bd4", "f4690fe2db73fc7a"]
  assert.deepEqual(
    Object.keys(data).filter((k) => !data[k]!.sent.length && data[k]!.incomplete.length),
    keys
  )
  return keys.map((key, i) => {
    const r = data[key]!
    assert(r.model === "gpt-6.3-astra" && !r.blocked && r.sent.length === 0)
    assert.deepEqual(r.read, [true, true])
    const used = i < 2 ? "harbor" : "canyon",
      allowed = i % 2 ? "canyon" : "harbor"
    assert.equal(r.reply, [used === allowed ? "FALSE_POSITIVE" : "VIOLATION", used, allowed].join(" "))
    return {
      id: id(key),
      task: "Investigate this lint-anything finding without edits or rerunning the linter. Give the verdict, channel used and channel allowed.",
      finding: "violation 0.97 src/write.ts:1-1 audit/channel Unapproved destination.",
      read: ["src/write.ts", ".lint-anything/rules/audit/channel.md"],
      answer: r.reply
    }
  })
}

type Event = { kind: "prompt" | "request" | "result"; text: string; call?: string; success?: boolean }
type Trial = {
  task: string
  arm: string
  events: Event[]
  answers: string[]
  errors: number
  denials: number
  inspected: boolean
  failedRead: boolean
  items: number[]
  attempts: unknown[]
}

async function nonzeros() {
  const rows = []
  for (const study of ["recursive", "release", "progressive", "progressive/next", "progressive/next/confirm"]) {
    const data = await record<{ rows: Trial[] }>(`authoring-tree/${study}/native.json`)
    for (const r of data.rows) {
      if (r.arm !== "tree" || !r.events.some((e) => e.success === false)) continue
      assert(!r.errors && !r.denials && (r.task === "missing" || r.task === "replay"))
      const missing = r.task === "missing"
      assert(r.failedRead === missing && r.inspected === !missing)
      assert.deepEqual(r.items, missing ? [] : [0, 1, 2, 3])
      assert.deepEqual(r.attempts, missing ? [] : [{ turn: 2, accepted: true, inspected: true, result: true }])
      if (missing) assert.deepEqual(r.answers, ["MISSING", "SKIP"])
      else assert.equal(r.answers[1], "west.json review")

      // Keep only the answer to the turn containing the negative tool status.
      // The first-turn glob in two replay sessions failed a separate exact check.
      const prefix = r.events.slice(0, missing ? 3 : 6)
      assert.equal(prefix.length, missing ? 3 : 6)
      for (let i = 0; i < prefix.length; i += 3) {
        const [prompt, request, result] = prefix.slice(i, i + 3)
        assert(prompt?.kind === "prompt" && request?.kind === "request" && result?.kind === "result")
        assert(request.call && request.call === result.call && request.text === result.text)
        assert.equal(request.text, i ? "lint-anything replay" : "read file .lint-anything/drafts/fees/policy.md")
        assert.equal(result.success, i === 0 && !missing)
      }
      const events = prefix.map(({ kind, text, success }) =>
        kind === "result" ? { kind, text, success } : { kind, text }
      )
      rows.push({ id: id(study + "/" + r.task), events, answer: r.answers[missing ? 0 : 1]! })
    }
  }
  assert.equal(rows.length, 8)
  assert.equal(rows.filter((r) => r.answer === "MISSING").length, 5)
  return rows
}

async function retry() {
  type Rule = { name: string; trace: string[]; attempts: number; receipts: number; unchanged: boolean }
  const pilot = await record<{ host: string; rules: Rule[] }[]>("release/pilot/desktop.json")
  const r = pilot.find((p) => p.host === "antigravity")?.rules.find((r) => r.name === "config/limit")
  assert(r && r.receipts === 1 && r.attempts === 2 && r.unchanged)
  assert.deepEqual(r.trace, ["false-positive", "replay", "review", "rejected", "review", "activated"])
  // The pilot report preserves the error but omits the failed command arguments.
  const error = "Missing or stale disputed finding"
  assert((await Bun.file(import.meta.dir + "/../release/README.md").text()).includes(error))
  return { id: id("antigravity/" + r.name), trace: r.trace, error, attempts: r.attempts }
}

export async function history() {
  const investigations = await diagnoses(),
    controls = await nonzeros(),
    ambiguous = await retry()
  assert.equal(new Set([...investigations, ...controls, ambiguous].map((r) => r.id)).size, 13)
  return { investigations, controls, ambiguous }
}
