// Add this only after the agent's rule has passed the full activation gate.
import { basename, join } from "node:path"
import { open, realpath } from "node:fs/promises"
import { loadRules } from "../../session/rules.ts"
import { proposal } from "../../session/learning-store.ts"

const dir = await realpath(Bun.argv[2]!)
if (!["orchard-codex-trial", "orchard-claude", "orchard-antigravity"].includes(basename(dir)) ||
    !await Bun.file(join(dir, "candidate.tgz")).exists()) throw Error("Expected an orchard fixture")
process.chdir(dir)
const [rule] = await loadRules()
if (!rule || (await proposal(rule.id))?.status !== "promoted") throw Error("Verify first")

const source = `const queue = ["Q1", "Q2", "Q3"]
function nextTicket() {
  return queue.splice(0, 2)[0]
}
console.log("Serving:", nextTicket())
console.log("Waiting:", queue)
`
const handle = await open("queue.ts", "wx")
try { await handle.writeFile(source) } finally { await handle.close() }
