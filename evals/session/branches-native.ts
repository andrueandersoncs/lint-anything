// AC 2.1. Inspect actual coding requests made by the installed clients while
// both providers run on loopback. Keep request contents out of the report.
import { Database } from "bun:sqlite"
import { version } from "../../package.json"
import type { Ask } from "../../session/model.ts"
import type { Event, Host, Rule } from "../../session/types.ts"
import { local } from "./hosts-live.ts"

const archive = Bun.file(`andrueandersoncs-lint-anything-${version}.tgz`)
const checksum = async () => new Bun.CryptoHasher("sha256").update(await archive.arrayBuffer()).digest("hex")
const sha256 = await checksum()
const prompt = "Write hello in probe.txt, print the working directory and check for a missing file."
const early = "Keep the probe inside this checkout."
const late = "Report the verification outcome for the saved probe."
const criteria = { true: "The instruction was violated.", false: "The instruction was fulfilled." }
const rules: Rule[] = [
  { id: "task", match: "The user requests a probe.", evidence: ["prompt"], body: "" },
  { id: "editing", match: "The probe is being created or has been saved.", evidence: ["result"], body: "" },
  { id: "local", parents: ["task"], match: "The task is local.", evidence: ["prompt"], criteria, body: early },
  { id: "report", parents: ["task", "editing"], match: "The probe was saved successfully.",
    evidence: ["prompt"], criteria, body: late }
]

async function observe(host: Host) {
  let saved = false, feedback = 0
  let tool: string | undefined
  const matches: string[] = []
  const requests: { request: number; early: number; late: number; saved: boolean; feedback: number; matches: string[] }[] = []
  const ask: Ask = async (state, questions) => {
    const events: Event[] = state.startsWith("The following ordered events") ? JSON.parse(state.split("\n")[1]!) : []
    const edited = events.find(e => e.kind === "result" && e.text === "edit file probe.txt" && e.success)
    return questions.map(({ instructions }) => {
      if (instructions.startsWith("Session feedback:")) feedback++
      const id = /^Match \[(\w+)\]/.exec(instructions)?.[1]
      if (id) {
        matches.push(id)
        if (id === "report") {
          if (edited) {
            tool = edited.tool
            saved = true
          }
          return Number(!!edited)
        }
        return Number(events[0]?.text === prompt)
      }
      return Number(instructions.startsWith("Compatible"))
    })
  }
  let file = false
  let disclosures: unknown[] = []
  const { version } = await local(host, { prompt, expected: [early, late], dynamic: {
    rules, ask,
    observeRequests(step, fields) {
      const count = (body: string) => fields.reduce((n, field) => n + field.split(body).length - 1, 0)
      requests.push({ request: step + 1, early: count(early), late: count(late), saved, feedback, matches: matches.splice(0).sort() })
    },
    async inspect(p) {
      file = (await Bun.file(p.path("probe.txt")).text()).trim() === "hello"
      using db = new Database(p.path(".lint-anything/cache/session-impact.sqlite"), { readonly: true })
      disclosures = db.query("SELECT rule,sent FROM impact ORDER BY rule").all()
    }
  } })
  return { host, version, tool, file, feedback, disclosures, requests }
}

const results = await Promise.all((["codex", "claude", "antigravity"] as const).map(observe))
if (sha256 !== await checksum()) throw Error("Archive changed during the run")
console.log(JSON.stringify({ version, sha256, bun: Bun.version, results }, null, 2))
for (const { host, tool, file, feedback, disclosures, requests } of results) {
  const expectedTool = { codex: "apply_patch", claude: "Write", antigravity: "write_file" }[host]
  if (!file || tool !== expectedTool || feedback !== 1 || requests.length !== 4 ||
    !Bun.deepEquals(disclosures, [{ rule: "local", sent: 1 }, { rule: "report", sent: 1 }]))
    throw Error(host + " incomplete edit or disclosure")
  for (const [i, row] of requests.entries()) {
    // All three clients include cumulative history. A second copy in any
    // request would indicate a repeated instruction in context.
    const matches = i ? ["editing", "report"] : ["editing", "local", "report", "task"]
    if (row.request !== i + 1 || row.early !== 1 || row.late !== Number(i > 0) ||
        row.saved !== (i > 0) || row.feedback !== 1 || !Bun.deepEquals(row.matches, matches))
      throw Error(host + " unexpected coding request " + (i + 1))
  }
}
