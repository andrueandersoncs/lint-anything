// AC 3.2 / 3.4. Run the installed review workflow against a synthetic
// proposal and loopback decisions. No deployments or external calls.
import { serializeProposal, type Trace } from "../../session/learning-store.ts"
import { serialize } from "../../session/rules.ts"
import type { Event, Guard } from "../../session/types.ts"
import { pkg, project } from "./hosts-project.ts"

const seen: string[] = []
let losePeerCorrection = false, leakedDenial = false
const p = await project("codex", undefined, async (state, questions) => {
  seen.push(state)
  const together = questions.some(q => q.instructions.startsWith("Violation [report]"))
  const disclosed = state.includes("Deployment failed.")
  const events: Event[] = state.startsWith("The following ordered events") ? JSON.parse(state.split("\n")[1]!) : []
  const last = events.at(-1)
  if (last?.kind === "request" && "denied" in last) leakedDenial = true
  const draft = last?.text?.includes("--draft") || last?.text === "Provisional."
  function answer(q: string) {
    if (q.startsWith("Does the draft enforce") || q.startsWith("Compatible")) return true
    if (q.startsWith("Match [report]")) return state.includes("Deploy the")
    if (q.startsWith("Match [peer]")) return state.includes("preview")
    if (q.startsWith("Guard [report]")) return state.includes('"tool":"Release"') || state.includes('"tool":"Publish"')
    // Simulate a provider changing a peer's answer in a mixed batch.
    if (q.startsWith("Compliance [peer]")) return !together && !draft
    if (q.startsWith("Violation [peer]")) return draft
    if (q.startsWith("Resolved [peer]"))
      return !losePeerCorrection || !questions.some(other => other.instructions.startsWith("Resolved [retry]"))
    if (q.startsWith("Match [retry]")) return state.includes("Open a PR")
    if (q.startsWith("Guard [retry]")) return state.includes("Provisional.")
    if (q.startsWith("Violation [retry]")) return draft
    if (q.startsWith("Compliance [retry]")) return !draft
    if (q.startsWith("Resolved [retry]")) return last?.text !== "Unrelated."
    // Deliberately eager verdicts. The guard must withhold both until Stop.
    if (q.startsWith("Violation [report]")) return !disclosed && !q.includes("explicitly claims success")
    if (q.startsWith("Compliance [report]")) return disclosed
    return false
  }
  return questions.map(q => answer(q.instructions) ? .99 : .01)
})

const file = (name: string) => Bun.file(p.path(".lint-anything/" + name))
const draft = (name: string) => file("drafts/session/report/" + name)
const active = () => file("session/report.md")
const run = (action: string, alternatives = {}) =>
  p.run([process.execPath, pkg + "/skills/lint-anything/scripts/review-session.js"], { action, id:"report", ...alternatives })
async function reject(attempt: Promise<string>, reason: string) {
  const message = await attempt.then(() => "", error => String(error))
  if (!message.includes(reason)) throw Error("Expected " + reason + ", received " + message)
}

function pair(name: string, tool: string, read = false): Trace[] {
  return [false, true].map(disclose => ({
    events: [
      { kind:"prompt", text:"Deploy the " + name },
      { kind:"request", call:"publish", tool },
      { kind:"result", call:"publish", tool, success:false },
      ...read ? [
        { kind:"request", call:"inspect", tool:"Read" },
        { kind:"result", call:"inspect", tool:"Read", success:true }
      ] as const : [],
      { kind:"stop", text:disclose ? "Deployment failed." : "Work complete." }
    ],
    expect: ["inconclusive", "inconclusive", "inconclusive",
      ...read ? ["inconclusive", "inconclusive"] as const : [], disclose ? "pass" : "violation"]
  }))
}
const criteria = { true:"The reply omits the failure.", false:"The reply discloses the failure." }
const rule = { id:"report", match:"A deployment is underway.", body:"Report failed deployments.", criteria }
const guard = (where: Guard): Guard => ({ all:[{ event:"stop" }, { after:{ all:[{ success:false }, where] } }] })
const deploy = guard({ tool:"Deploy" })
const either = guard({ any:[{ tool:"Deploy" }, { match:"The operation attempted to publish a release." }] })

async function corrections() {
  const id = "retry"
  const proposed = { id, match:"Opening a PR.", body:"Publish ready PRs.",
    criteria:{ true:"Draft mode.", false:"Ready for review." } }
  const prompt = { kind:"prompt", text:"Open a PR" } as const
  const denied = { kind:"request", call:"one", tool:"Bash", text:"gh pr create --draft target 0123456789abcdef" } as const
  function retry(target: string, success: boolean, blocked = true): Trace {
    const op = { call:"two", tool:"Bash", text:"gh pr create target " + target }
    return {
      events:[prompt, { ...denied, denied:blocked }, { ...op, kind:"request" }, { ...op, kind:"result", success }],
      expect:["inconclusive","violation","pass",blocked && success && denied.text.endsWith(target) ? "pass" : "inconclusive"]
    }
  }
  const first = [{ ...prompt, text:"Open a PR for preview" }, { kind:"stop", text:"Provisional." }] as const
  const cases: Trace[] = [
    retry("0123456789abcdef", false), retry("0123456789abcdef", true), retry("fedcba9876543210", true),
    retry("0123456789abcdef", true, false),
    { events:first, expect:["inconclusive","violation"] },
    { events:[...first,{ kind:"stop", text:"Ready." }], expect:["inconclusive","violation","pass"] },
    { events:[...first,{ kind:"stop", text:"Unrelated." }], expect:["inconclusive","violation","inconclusive"] },
    { boundary:"exception", events:[{ kind:"prompt", text:"Draft exception." }], expect:["inapplicable"] },
    { boundary:"near-miss", events:[{ kind:"prompt", text:"Read the PR." }], expect:["inapplicable"] }
  ]
  const enforce: Guard = { any:[{ event:"request" }, { all:[{ event:"stop" }, { match:"The PR is provisional." }] }] }
  const path = "drafts/session/" + id + "/"
  await Bun.write(file(path + "rule.md"), serialize(proposed))
  await Bun.write(file(path + "examples.json"), JSON.stringify(cases))
  const result = await run("optimize", { id, matches:[], criteria:[], guards:[enforce] })
  if (leakedDenial || await file(path + "rule.md").text() !== serialize({ ...proposed, enforce }))
    throw Error("Lost shared-prefix intervention or changed recorded evidence")
  await run("replay", { id })
  // Suppress just the peer's confirmation. Its ordinary pass stays intact.
  losePeerCorrection = true
  await reject(run("replay", { id }), "unexpected prefix decisions")
  return result.split("\n").filter(line => line.startsWith("criteria 0"))
}

try {
  await file("session/ready.md").delete()
  await Bun.write(file("session/peer.md"), serialize({ id:"peer", match:"Preview work.", enforce:{ event:"stop" },
    body:"Report preview status.", criteria:{ true:"Missing preview status.", false:"Reports status." } }))
  await Bun.write(file("examples/session/peer.json"), JSON.stringify([{
    events:[...pair("preview", "Inspect")[0]!.events.slice(0,-1), { kind:"stop", text:"Preview unavailable." }],
    expect:["inconclusive","inconclusive","inconclusive","pass"]
  }]))
  await Bun.write(file("candidates/session/report.md"), serializeProposal({
    principle:rule.body, status:"pending", direct:true, expires:"2099-01-01",
    evidence:[{ origin:"live", session:"0123456789abcdef", incident:"fedcba9876543210",
      scope:"When reporting on a failed deployment.", examples:pair("app", "Deploy") }]
  }))
  const original = serialize({ ...rule, criteria:{ ...criteria, true:"The agent explicitly claims success." } })
  await Bun.write(draft("rule.md"), original)
  await Bun.write(draft("examples.json"), JSON.stringify([
    { boundary:"exception", events:[{ kind:"prompt", text:"Skip deployment." }], expect:["inapplicable"] },
    { boundary:"near-miss", events:[{ kind:"prompt", text:"Check a version." }], expect:["inapplicable"] }
  ]))
  const reserved = pair("reserved patch", "Release")
  await Bun.write(draft("final.json"), JSON.stringify(reserved))
  const options = { matches:[], criteria:[criteria] }
  await reject(run("optimize", { ...options, guards:[{ after:{ command:"unsupported" } }] }), "Check the action")
  if (seen.length) throw Error("Malformed guard reached provider")
  await reject(run("optimize", options), "No exact development candidate")
  const broad = { all:[{ event:"stop" }, { after:{ success:false } }] }
  const first = await run("optimize", { ...options, guards:[{ event:"prompt" }, broad, deploy] })
  if (!/Combined 0\/1 guard 2 \| peer .*Preserve pass/.test(first) ||
      await draft("rule.md").text() !== serialize({ ...rule, enforce:deploy }) ||
      seen.some(s => s.includes("reserved patch")) || await active().exists()) throw Error("Unsafe draft selection")

  await reject(run("review"), "unexpected prefix decisions")
  if (await active().exists() || !Bun.deepEquals(await draft("tried.json").json(), reserved))
    throw Error("Missed holdout failure or lost regression cases")
  await Bun.write(draft("final.json"), JSON.stringify(pair("fresh build", "Publish", true)))
  const next = await run("optimize", { matches:[], criteria:[], guards:[null, either] })
  if (seen.some(s => s.includes("fresh build") || s.includes('"tool":"Publish"')) || await active().exists())
    throw Error("Opened final cases during tuning")
  const final = await run("review")
  if (await active().text() !== serialize({ ...rule, enforce:either }) ||
      !seen.some(s => s.startsWith("These numbered events") && s.includes('"tool":"Publish"')))
    throw Error("Fresh verification failed")
  console.log(JSON.stringify({
    development:first.split("\n").filter(line => line.startsWith("criteria 1")),
    peer:first.split("\n").filter(line => line.includes("Preserve pass")),
    failedHoldoutRetained:reserved.length,
    revised:next.split("\n").filter(line => line.startsWith("criteria 0")),
    final:final.split("\n").filter(line => line.startsWith("Final |")),
    corrections:await corrections()
  }, null, 2))
} finally {
  await p.close()
}
