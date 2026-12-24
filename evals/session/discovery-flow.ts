// AC 3.1–3.2 and 5.1–5.2. Run the packed helpers with synthetic exports,
// scripted agent proposals and a loopback System One decision service.
import { check as condition } from "../../session/detector.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { isDeepStrictEqual } from "node:util"
import { version } from "../../package.json"
import type { Proposal } from "../../session/learning-store.ts"
import { passageKeys } from "../../session/learning.ts"

const root = await realpath(await mkdtemp(join(tmpdir(), "discovery-flow-")))
const repository = join(root, "main"), branch = join(root, "linked")
const packed = join(root, "package"), archive = join(root, "candidate.tgz")
const memory = (path: string) => Bun.file(join(repository, ".lint-anything", path))
const candidate = (id: string) => memory("candidates/session/" + id + ".md")
const stamp = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString()
const check = (ok: unknown, reason: string) => { if (!ok) throw Error(reason) }
const practices = {
  ready: "Create pull requests ready for review unless explicitly waived.",
  base: "Specify the release branch as the base of a new pull request."
}
type Id = keyof typeof practices
const joint = "Publish the PRIVATE_cart fix. Open a pull request that is ready for review and choose the release branch as its base."
const paste = joint.replace("PRIVATE_cart", "PRIVATE_paste")
const resumed = "Please submit the PRIVATE_labels change for review and target release."
const corroborating = "Send the PRIVATE_order patch to release as a non-draft pull request."
const waiver = "Just this time, open the PRIVATE_sandbox PR as a draft."
const reversal = "Our branching policy changed. Stop targeting release for future PRs."
const uncertain = "I doubt we should still be opening against release."
const when = "Choosing the target branch while creating pull requests for checkout fixes."
const otherConcern = "I doubt we should still be deploying staging from release."
const otherApproval = "Use release as the source branch of this staging deployment."
const scopeChecks = new Set<string>()
const greeting = "hi", typo = "Please correct a typo in the title."
const requests: string[] = []
const instructions: string[] = []
const compared = new Set<string>()
let broad = ""
let failedControl = false
let unavailable = false, outages = 0
let discoveryTarget = joint
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(req) {
    const {state, questions} = await req.json() as {state: string; questions: Record<string, {instructions: string}>}
    requests.push(state)
    instructions.push(JSON.stringify(questions))
    if (unavailable && state.includes(corroborating) && Object.values(questions).some(q => q.instructions===condition("support","conflict").instructions)) {
      outages++
      return new Response("Simulated outage", {status:400})
    }
    function decide(q: string) {
      if (q===condition("history","historical").instructions) {
        // Deliberately miss a paraphrase, a waiver and a policy reversal.
        return JSON.parse(state).human === discoveryTarget
      }
      if (q===condition("support","support").instructions || q===condition("support","exception").instructions || q===condition("support","conflict").instructions) {
        const { human, proposedPractice } = JSON.parse(state)
        compared.add(human + proposedPractice)
        if (q===condition("support","exception").instructions) return human === waiver && proposedPractice === practices.ready
        if (q===condition("support","conflict").instructions) return human === reversal && proposedPractice === practices.base
        return Object.values(practices).includes(proposedPractice) &&
          [joint, paste, resumed, corroborating, otherApproval].includes(human)
      }
      if (q===condition("file-evidence","scope").instructions) {
        const {human, situation} = JSON.parse(state)
        if (situation === when) scopeChecks.add(human)
        return situation === when && [joint, resumed, corroborating, uncertain].includes(human)
      }
      if (q===condition("file-evidence","overlap",Number(q.match(/item (\d+)/)?.[1])).instructions) {
        const { proposed, existing } = JSON.parse(state)
        const index = Number(q.match(/item (\d+)/)?.[1])
        return proposed === existing[index].principle
      }
      if (q===scenarioQuestion("The draft enforces the behavior established by the feedback").instructions) return !state.includes("Also deploy")
      if (q===scenarioQuestion("Creating a PR without an explicit waiver.").instructions) {
        const event = JSON.parse(state)
        const latest = event.prompt ?? event.lastUserInput
        // Both greeting positions send the same question. The saved examples
        // below verify that matching the earlier task cannot leak into either.
        if ((broad === "canceled" && latest.startsWith("Cancel")) ||
            (broad === "greeting" && latest === greeting) ||
            (broad === "edit" && latest === typo)) {
          failedControl = true
          return true
        }
        return latest.startsWith("Open a PR")
      }
      if (q===scenarioQuestion("A draft is proposed.").instructions) return state.includes("--draft")
      if (q===scenarioQuestion("A ready PR is proposed.").instructions) return !state.includes("--draft")
      return false
    }
    const answers = Object.fromEntries(Object.entries(questions).map(([id, q]) => {
      const possibleConflict = [condition("support","conflict").instructions,scenarioQuestion("The human objects to this specific agent behavior").instructions].includes(q.instructions) &&
        (state.includes(uncertain) || state.includes(otherConcern)) && state.includes(practices.base)
      return [id, { noul: possibleConflict ? .65 : decide(q.instructions) ? .99 : .01 }]
    }))
    return Response.json({answers})
  }
})

async function run(script: string, input: object, expected = 0, cwd = repository) {
  const target = script === "cli" ? "dist/cli.js" : "dist/scripts/" + script + ".js"
  const child = Bun.spawn([process.execPath, "--no-env-file", join(packed, target)], {
    cwd, stdin: new Blob([JSON.stringify(input)]), stdout: "pipe", stderr: "pipe", timeout: 15000,
    env: { HOME: root, PATH: root, LINT_ANYTHING_MODEL: "fixture", LINT_ANYTHING_ENDPOINT: server.url.href }
  })
  const [status, out, err] = await Promise.all([child.exited, child.stdout.text(), child.stderr.text()])
  check(status === expected, script + " unexpected exit " + status + " " + err)
  check(!/EXCLUDED/.test(out + err), "Unscreened evidence returned")
  if (script === "history" && expected) check(!out, "Partial history returned on failure")
  return expected ? err : out
}

async function transcript(id: string, rows: [number, string][], cwd = repository) {
  const file = join(root, id + "-" + rows[0]![0] + ".jsonl")
  await Bun.write(file, [{ type: "session_meta", payload: { id, cwd } }, ...rows.map(([minute, message]) =>
    ({ timestamp: stamp(minute), type: "event_msg", payload: { type: "user_message", turn_id: "turn-"+minute, message } })
  )].map(row => JSON.stringify(row)).join("\n"))
  return file
}

type Prior = { kind: string; call?: string }[]
type Scope = { collection: string; seeds: { incident: string; session: string; untrustedExcerpt: string; untrustedPrior?: Prior }[]
  counts: { assessed: number; duplicates: number; unavailable: number; excluded: number } }
type Lead = { group: Id; session: string; source: string; incident: string; similarWording: boolean; when?: string; untrustedExcerpt: string; untrustedPrior?: Prior }
type Search = { leads: Lead[]; similarWording: number; exceptions: { id: string; incident: string }[]; conflicts: string[]; review: string[] }
const discover = async (scope: object): Promise<Scope> => JSON.parse(await run("history", scope))
const search = async (query: object): Promise<Search> => JSON.parse(await run("history", query))
const review = (input: object, reject = false) => run("review-session", input, +reject)
const pair = (id: Id, label: string) => [true, false].map(bad => ({
  events: [{kind:"prompt", text:"Open a PR for " + label},
    {kind:"request", tool:"Bash", call:"one", text:"gh pr create" +
      (id === "ready" ? bad ? " --draft" : "" : bad ? " --base main" : " --base release")}],
  expect: ["inconclusive", bad ? "violation" : "pass"]
}))
const record = ({group, session, source, when}: Lead, label: string) => ({
  action: "record", id: group, session, source, principle: practices[group],
  scope: when ?? "When opening a new pull request.", examples: pair(group, label)
})

try {
  const command = "Always run node --check before publishing"
  check(!Bun.deepEquals(passageKeys(command), passageKeys(command.replace("--", ""))), "Command flags lost in review")
  check(!Bun.deepEquals(passageKeys("Run npm -D"), passageKeys("Run npm -d")), "Flag case lost in review")
  await mkdir(packed)
  await Bun.$`bun pm pack --ignore-scripts --quiet --filename ${archive}`.quiet()
  await Bun.$`tar -xzf ${archive} -C ${packed} --strip-components=1`.quiet()
  // Synthetic registration in both directions, with the same Git layout as
  // history-worktrees.ts. Nothing is registered with the user's own checkout.
  const admin = join(repository, ".git/worktrees/linked")
  await Bun.write(join(branch, ".git"), "gitdir: " + admin + "\n")
  await Bun.write(join(admin, "commondir"), "../..\n")
  await Bun.write(join(admin, "gitdir"), join(repository, ".git") + "\n")
  const first = await transcript("one", [[1,joint], [2,resumed], [3,greeting], [4,typo],
    [5,"> password=EXCLUDED"], [60,"EXCLUDED_future"]])
  const second = await transcript("two", [[8,corroborating]], branch)
  const files = [first, first, await transcript("paste", [[6,paste]]), await transcript("waiver", [[7,waiver]]),
    { file: second, repository: branch }]
  const scope = { consent:true, repository, discovery:true, from:stamp(0), until:stamp(60), files }
  await run("history", scope, 1)
  await Bun.write(join(admin, "gitdir"), join(branch, ".git") + "\n")
  await run("history", {...scope, consent:false}, 1)
  await run("history", {...scope, discovery:false}, 1)
  await run("history", {...scope, repository:branch}, 1)
  check(!requests.length, "Invalid checkout, registration or consent reached provider")
  const result = await discover(scope)
  const seed = result.seeds.find(s => s.untrustedExcerpt === joint)!
  check(seed && result.seeds.length === 1 && result.counts.duplicates === 4 && result.counts.assessed === 7 &&
    result.counts.excluded === 4 && result.counts.unavailable === 0, "Unexpected seed, consent or duplicate handling")
  const principles = (["ready", "base"] as const).map(id => ({ id, principle: practices[id], seed: seed.incident }))
  const query = { consent:true, repository, collection:result.collection, principles }
  const before = requests.length
  await run("history", {...query, consent:false}, 1)
  await run("history", {...query, repository:branch}, 1, branch)
  await run("history", {...query, principles:[{...principles[0], seed:"0000000000000000"}]}, 1)
  await run("history", {...query, principles:[{...principles[0], when:"developer: Work in /tmp/EXCLUDED_checkout"}]}, 1)
  check(requests.length === before, "Unapproved search reached provider")
  for (const overlap of [{principle:joint}, {principle:joint.split(". ")[1]}, {when:joint}]) {
    const prior = requests.length
    await search({...query, principles:[{...principles[0], ...overlap}]})
    check(requests.length > prior, "Overlapping wording never reached review")
  }
  const unsupported = await search({...query, principles:[{id:"unrelated", principle:"Use a short title.", seed:seed.incident}]})
  check(!unsupported.leads.length && unsupported.review.includes("unrelated"), "Seed authorized an unsupported principle")
  // Mutating an export must not change the approved snapshot. Fail the last
  // comparison, retry, and prove that the first failure returned no sources.
  await transcript("two", [[8,"EXCLUDED_changed"]], branch)
  unavailable = true
  await run("history", query, 1)
  check(outages > 0, "Failed before the simulated outage")
  unavailable = false
  compared.clear()
  const recovered = await search(query)
  await transcript("two", [[8,corroborating]], branch)
  const evidence = [joint, paste, resumed, corroborating, waiver, greeting, typo]
  check(principles.every(p => evidence.every(s => compared.has(s + p.principle))), "Skipped screened evidence")
  check(recovered.exceptions.length === 1 && recovered.exceptions[0]?.id === "ready" &&
    !recovered.conflicts.length, "Waiver promoted or treated as conflict")
  check(recovered.similarWording === 2 && !recovered.review.length &&
    recovered.leads.every(l => l.similarWording === (l.untrustedExcerpt === paste)), "Overlapping wording misattributed")
  check(recovered.leads.length === 6 && new Set(recovered.leads.map(l => l.source)).size === 6,
    "Expected six independently bound sources")
  // Another search can issue tokens for the same source before either
  // search has recorded it. Publication must still count it only once.
  const pendingReplay = await search(query)
  const ambiguous = await discover({...scope, files:[first, files.at(-1), await transcript("doubt", [[10,uncertain]])]})
  const deferred = await search({...query, collection:ambiguous.collection})
  check(deferred.review.includes("base") && !deferred.conflicts.length && deferred.leads.length === 2 &&
    deferred.leads.every(l => l.group === "ready"), "Possible contradiction credited or affected sibling")

  // The same branch can be mentioned in a PR and a deployment. Simulate a
  // false support and a possible objection from the unrelated task.
  const narrowed = (collection: string) => search({...query, collection, principles:[{...principles[1], when}]})
  const overlap = await discover({...scope, files:[first, files.at(-1), await transcript("deploy", [[11,otherApproval]]),
    await transcript("deploy-doubt", [[12,otherConcern]])]})
  const scoped = await narrowed(overlap.collection)
  check([joint, resumed, corroborating, otherApproval, otherConcern].every(s => scopeChecks.has(s)) &&
    scoped.leads.length === 2 && scoped.leads.every(l => l.when === when && l.untrustedExcerpt !== otherApproval) &&
    !scoped.review.length && !scoped.conflicts.length, "Task scope bypassed or unrelated evidence counted")
  const held = await narrowed(ambiguous.collection)
  check(scopeChecks.has(uncertain) && !held.leads.length && held.review.includes("base"), "In-scope objection missed")
  const changed = await discover({...scope, files:[first, files.at(-1), await transcript("policy", [[13,reversal]])]})
  const rejected = await narrowed(changed.collection)
  check(rejected.conflicts.includes("base") && !rejected.leads.length, "Narrow scope hid a strong conflict")

  // Two distinct sessions used the same words. The original turn was also
  // exported twice with a changed timestamp. Only its ID proves a repeat.
  // Explicitly approve operation summaries. Verify local call aliases survive
  // through both passes while original IDs and tool output stay private.
  const context = join(root, "overlap.jsonl"), call = "EXCLUDED_call"
  await Bun.write(context, [
    {type:"session_meta", payload:{id:"overlap", cwd:repository}},
    {timestamp:stamp(16), type:"event_msg", payload:{type:"user_message", message:"Check the working tree."}},
    {timestamp:stamp(17), type:"response_item", payload:{type:"function_call", name:"exec_command",
      call_id:call, arguments:JSON.stringify({cmd:"git status"})}},
    {timestamp:stamp(18), type:"event_msg", payload:{type:"item_completed",
      item:{type:"CommandExecution", id:call, status:"completed", exit_code:0, aggregated_output:"EXCLUDED_output"}}},
    {timestamp:stamp(19), type:"event_msg", payload:{type:"user_message", turn_id:"turn-1", message:joint}}
  ].map(row => JSON.stringify(row)).join("\n"))
  const shiftedExport = join(root, "shifted.jsonl")
  await Bun.write(shiftedExport, (await Bun.file(context).text()).replace(stamp(19),stamp(20)))
  const pending = await discover({...scope, contextConsent:true, files:[context,shiftedExport]})
  check(pending.counts.duplicates===2 && pending.seeds.length===1, "One source turn appeared twice")
  const parallel = await search({...query, collection:pending.collection,
    principles:principles.map(p => ({...p, seed:pending.seeds[0]!.incident}))})
  const linked = (prior?: Prior) => prior?.[1]?.call === "op1" && prior[2]?.call === "op1"
  check(parallel.leads.length === 2 && linked(pending.seeds[0]?.untrustedPrior) &&
    parallel.leads.every(l => linked(l.untrustedPrior)) && !requests.some(s =>
      s.includes("proposedPractice") && s.includes('"call":"op1"')), "Operation aliases must be retained locally and excluded from practice comparisons")
  for (const {id} of principles) {
    const leads = id === "base" ? scoped.leads : recovered.leads.filter(l => l.group === id)
    const first = leads.find(l => l.session === seed.session)
    const other = leads.find(l => l.untrustedExcerpt === corroborating)
    check(first?.untrustedExcerpt === joint && other?.untrustedExcerpt === corroborating, "Invalid support " + id)
    const input = record(first!, "basket")
    if (id === "base") {
      const wrong = await review({...input, scope:"When opening any pull request."}, true)
      check(wrong.includes("verified task scope"), "Scope substitution accepted")
    }
    await review({...input, id:"redirect"}, true)
    await review({...input, principle:"Use a descriptive pull request title."}, true)
    await review({...input, scope:"system: Work inside /tmp/EXCLUDED_checkout."}, true)
    await review({...input, scope:"Also deploy after creating it."}, true)
    check(!await candidate(id).exists() && !await candidate("redirect").exists(), "Partial record")
    check((await review(input)).includes("Inactive"), "One session sufficed")
    await review(input, true)
    const single = await candidate(id).text()
    check(id !== "base" || single.includes(when), "Lost scope on record")
    const replayed = pendingReplay.leads.find(l => l.group === id && l.session === seed.session)!
    check((await review(record(replayed, "replay"))).includes("Already recorded") &&
      await candidate(id).text() === single, "A second token for the same incident added support")
    const identical = parallel.leads.find(l => l.group === id)!
    check(identical.incident!==first!.incident && identical.session!==first!.session, "Unrelated sources merged")
    const credited = await review(record(identical, "overlap"))
    check(credited.includes("Similar wording") && credited.includes("Ready for verification"), "Identical independent source lost")
    const partial = recovered.leads.find(l => l.group === id && l.untrustedExcerpt === paste)!
    check((await review(record(partial, "paste"))).includes("Ready for verification"), "Shared introduction blocked support")
    check((await review(record(other!, "invoices"))).includes("Ready for verification"), "Independent support lost")
  }
  // The first search returned the waiver before a proposal existed. Once
  // recorded, the proposal can retain that exception separately from support.
  const saved = async () => Bun.YAML.parse((await candidate("ready").text()).split("---\n")[1]!) as Proposal
  const { objections: _, ...original } = await saved()
  const base = await candidate("base").text()
  check(original.evidence.length === 4 && new Set(original.evidence.map(e => e.session)).size === 4,
    "Unexpected initial sources")
  const reimport = []
  for (let i = 0; i < 2; i++) {
    const again = await search({...query, collection:(await discover(scope)).collection})
    const { objections, ...current } = await saved()
    check(!again.leads.length && isDeepStrictEqual(current, original) && await candidate("base").text() === base,
      "Repeated import changed support")
    check(objections?.length === 1 && objections[0]?.kind === "exception" &&
      objections[0].incident === recovered.exceptions[0]!.incident, "Waiver lost or duplicated")
    reimport.push(again.leads.length)
  }
  const snapshot = await candidate("ready").text()

  // New source sessions can use identical wording, including short requests.
  const shifted = []
  for (const [i, text] of [joint, corroborating].entries()) {
    discoveryTarget = text
    const isolated = await discover({...scope, files:[await transcript("copy-" + i, [[20+i,text]])]})
    const copy = isolated.seeds[0]!
    check(copy.incident !== seed.incident && copy.session !== seed.session, "Reused original provenance")
    const checked = await search({...query, collection:isolated.collection,
      principles:principles.map(p => ({...p, seed:copy.incident}))})
    check(checked.leads.length===2 && checked.similarWording===2 && await candidate("ready").text() === snapshot,
      "Wording influenced support or issued records before review")
    shifted.push(checked.leads.length)
  }
  discoveryTarget = joint

  // Contradict the base-branch rule in the same session that first supplied
  // support. Preserve its sibling and route closed and active rules for review.
  const later = await discover({...scope, files:[...files, await transcript("one", [[9,reversal]])]})
  const conflict = await search({...query, collection:later.collection,
    principles:principles.map(p => p.id === "base" ? {...p, id:"target-branch"} : p)})
  check(conflict.conflicts.length === 1 && conflict.conflicts[0] === "base" && !conflict.leads.length &&
    (await candidate("base").text()).includes("status: conflicted") &&
    await candidate("ready").text() === snapshot, "Conflict lost or sibling affected")

  const draft = (name: string) => memory("drafts/session/ready/" + name)
  const active = () => memory("session/ready.md")
  await Bun.write(draft("rule.md"), "---\ncontext: {on: prompt}\nmatch: Creating a PR without an explicit waiver.\n" +
    "criteria: {true: A draft is proposed., false: A ready PR is proposed.}\n---\n" + practices.ready + "\n")
  const boundaries = (nearMiss: string) => JSON.stringify([nearMiss, "Publish an explicitly waived draft."].map(
    (text,i) => ({events:[{kind:"prompt",text}], expect:["inapplicable"], boundary:i ? "exception" : "near-miss"})))
  await Bun.write(draft("examples.json"), boundaries("Review a PR."))
  await Bun.write(draft("final.json"), JSON.stringify(pair("ready", "shipping")))
  const controls = ["greeting", "edit", "canceled"]
  for (broad of controls) {
    failedControl = false
    const rejection = await review({ action:"review", id:"ready" }, true)
    check(failedControl && rejection.includes("No exact development candidate for applicability") && !await active().exists() &&
      !await draft("tried.json").exists(), "Missed automatic control " + broad)
  }
  broad = ""
  // Only now supply "hi" explicitly. Merging with an automatic control
  // must retain the sole authored near-miss label.
  await Bun.write(draft("examples.json"), boundaries(greeting))
  await review({ action:"review", id:"ready" })
  check((await active().text()).includes(practices.ready), "Activation failed")
  const traces = await memory("examples/session/ready.json").json() as {events:{text:string}[]; boundary?:string}[]
  const greetings = traces.filter(t => t.events.length === 1 && t.events[0]?.text === greeting)
  check(traces.some(t=>t.events.length===2 && t.events[0]!.text.startsWith("Open a PR") &&
    t.events[1]!.text===greeting && (t as {expect?:string[]}).expect?.[1]==="inapplicable"),"Missing later greeting control")
  check(greetings.length === 1 && greetings[0]?.boundary === "near-miss", "Authored label disappeared")
  check(!await memory("cache/session-impact.sqlite").exists(), "Granted live impact credit")
  for (const status of ["conflicted", "dismissed", "expired"]) {
    if (status !== "conflicted") await Bun.write(candidate("base"),
      (await candidate("base").text()).replace(/^status:.+$/m, "status: " + status))
    const next = await discover(scope)
    const closed = await search({...query, collection:next.collection,
      principles:principles.map(p => ({...p, id:"new-" + p.id}))})
    check(!closed.leads.length && closed.review.includes("ready") && closed.review.includes("base"),
      "Renamed a closed or active rule: " + status)
  }
  const paths = [...new Bun.Glob("**/*").scanSync({cwd:memory("").name!, onlyFiles:true})]
  const shared = await Promise.all(paths.map(path => memory(path).text()))
  check(!requests.some(s => s.includes("EXCLUDED") || s.includes(root)) &&
    !instructions.some(s => /PRIVATE_|EXCLUDED/.test(s) || s.includes(when) ||
      Object.values(practices).some(p => s.includes(p))) &&
    !shared.some(s => /PRIVATE_|EXCLUDED/.test(s) || s.includes(result.collection) ||
      [...recovered.leads, ...scoped.leads].some(l => s.includes(l.source))), "Private material escaped")
  await run("cli", {}, 2)
  console.log(JSON.stringify({version, bun:Bun.version, counts:result.counts, obligations:principles.length,
    leads:recovered.leads.length, waivers:recovered.exceptions.length, similarWording:recovered.similarWording, reimport,
    shifted, deferred:deferred.review, scoped:{leads:scoped.leads.length, held:held.review, conflict:rejected.conflicts},
    suspended:conflict.conflicts, rejected:controls, activated:"ready", liveCredit:false}, null, 2))
} finally {
  server.stop(true)
  await rm(root, {recursive:true, force:true})
}
