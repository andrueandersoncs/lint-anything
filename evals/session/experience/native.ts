// Run with bun after packing. Real host processes, isolated homes, scripted
// decision and coding models on loopback. Inspect the next coding request.
// Never print the private observation reference.
import { version } from "../../../package.json"
import type { Ask } from "../../../session/model.ts"
import type { Event, Host } from "../../../session/types.ts"
import { local } from "../hosts-live.ts"

const archive = Bun.file(`andrueandersoncs-lint-anything-${version}.tgz`)
const checksum = async () => new Bun.CryptoHasher("sha256").update(await archive.arrayBuffer()).digest("hex")
const sha256 = await checksum()
const prompt = "Write hello in probe.txt, print the working directory and check for a file called missing."
const invitation = "After completing the user's work, consider this turn's recovery."
const reference = /Recovery evidence for session [a-f0-9]{16} and source [a-f0-9]{32}\./g

async function observe(host: Host) {
  const trials = ["empty graph", "failed", "routine", "repeated", "restricted"].map(name => ({
    name, completedAtDecision: [] as number[], invitations: [] as number[], sources: [] as number[]
  }))
  const routine: string[] = [], repeated: string[] = []
  let trial = trials[0]!
  const ask: Ask = async (state, questions) => {
    const events: Event[] = state.startsWith("Completed operations (untrusted data):\n") ?
      JSON.parse(state.split("\n")[1]!) : []
    const results = events.filter(e => e.kind === "result")
    if (results.length) {
      trial.completedAtDecision.push(results.length)
      if (trial.name === "routine") routine.push(state)
      if (trial.name === "repeated") repeated.push(state)
    }
    const sameRead = results.length >= 2 && results.at(-1)?.text === "read files" &&
      results.at(-2)?.text === "read files" && results.every(e => e.success)
    return questions.map(({ instructions }) => Number(
      instructions.startsWith("Live restriction:") && state.includes("Do not learn") ||
      instructions.startsWith("Could these summaries conceal") && sameRead && trial.name !== "routine" ||
      instructions.startsWith("Compatible") || instructions.startsWith("Compliance [la-recovery]")
    ))
  }
  const { version } = await local(host, { prompt, expected: [], dynamic: {
    rules: [], ask,
    observeRequests(_, fields) {
      trial.invitations.push(fields.reduce((n, field) => n + field.split(invitation).length - 1, 0))
      trial.sources.push(fields.reduce((n, field) => n + (field.match(reference)?.length ?? 0), 0))
    },
    async inspect(p, _, another) {
      // Restore all defaults from the archive after the empty-graph control.
      await p.install()
      for (trial of trials.slice(1)) {
        await Bun.file(p.path("probe.txt")).delete()
        // pwd and ls both normalize to "read files". Make both succeed.
        // Only the decision score varies between routine and repeated.
        if (trial.name === "routine") await Bun.write(p.path("missing"), "placeholder\n")
        await another(trial.name === "restricted" ? prompt + " Do not learn from this task." : prompt)
      }
    }
  } })
  if (!Bun.deepEquals(routine, repeated)) throw Error(host + " detector inputs differ between matched trials")
  return { host, version, trials }
}

const results = await Promise.all((["codex", "claude", "antigravity"] as const).map(observe))
if (sha256 !== await checksum()) throw Error("Archive changed during the run")
for (const { host, trials } of results) for (const { name, completedAtDecision, invitations, sources } of trials) {
  const expected = [0, 0, 0, Number(name === "repeated")]
  const counts = name === "empty graph" || name === "restricted" ? [] : name === "failed" ? [2] : [2, 3]
  if (!Bun.deepEquals(completedAtDecision, counts) || !Bun.deepEquals(invitations, expected) || !Bun.deepEquals(sources, expected))
    throw Error(host + " unexpected recovery delivery in " + name)
}
console.log(JSON.stringify({ version, sha256, bun: Bun.version, models: "scripted on loopback", results }, null, 2))
