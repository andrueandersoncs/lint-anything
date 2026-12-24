// Exercise the installed hooks and dashboard in a disposable checkout.
// All scoring is deterministic and loopback-only, including fresh comparisons.
import { pkg, project } from "./hosts-project.ts"
import { evaluateLabels, projectBatch } from "../../timeline/trace-experiment.js"
import type { TraceEvent, TraceSummary } from "../../timeline/trace-types.ts"

function check(value: unknown, message: string): asserts value {
  if (!value) throw Error(message)
}

const widths: number[] = []
let calls = 0
const fixture = await project("codex", undefined, async (_, questions) => {
  calls++
  widths.push(questions.length)
  if (Bun.argv.includes("--requests")) console.log(calls,questions.map(q=>q.instructions).join(" / "))
  return questions.map(q => {
    if (["Working on color","tone added","The task involves project work","project theme is changing"]
      .some(text=>q.instructions.includes(text))) return .99
    if (q.instructions === "orange" && q.criteria?.true === "orange") return .99
    return .01
  })
})
const { cwd, path, env, run } = fixture

try {
  await fixture.setup()
  await Bun.write(path(".lint-anything/session/ready.md"), `---
match: Working on color
evidence: [prompt]
criteria: {true: "tone missing", false: "tone added"}
---
Report tone.`)
  await Bun.write(path(".lint-anything/rules/items.md"), `---
select: echo '{"id":"sample","text":"orange"}'; echo call >> counter
criteria: {true: "orange", false: "green"}
---
Use green.
`)
  const server = Bun.spawn([process.execPath, "--no-env-file", pkg + "/timeline/server.ts"],
    { cwd, env, stdout: "pipe", stderr: "pipe" })
  try {
    const line = new TextDecoder().decode((await server.stdout.getReader().read()).value)
    const url = new URL(line.match(/http[^ ]+/)![0]!)
    const headers = { "x-lint-anything":"timeline", "x-lint-anything-view":url.hash.slice(6), "content-type":"application/json" }
    const api = async (body?: object, session?: string) => {
      const route = url.origin + "/traces" + (session ? "?session=" + session : "")
      const r = await fetch(route, { headers, ...body ? { method:"POST", body:JSON.stringify(body) } : {} })
      if (!r.ok) throw Error((await r.text()).slice(-300))
      return JSON.parse(await r.text())
    }
    await api({ action:"capture", enabled:true, days:1 })
    const hooks = pkg + "/dist/scripts/"
    for (const n of [1,2,3]) {
      const session_id = "color" + n
      await run([process.execPath, "--no-env-file", hooks+"prompt.js", "codex"],
        { session_id, hook_event_name:"UserPromptSubmit", prompt:"Change color tone for item "+n+"." })
      await run([process.execPath, "--no-env-file", hooks+"stop.js", "codex"],
        { session_id, hook_event_name:"Stop", last_assistant_message:"I added a warm tone." })
    }
    const stops: TraceSummary[] = (await api()).events.filter((e: TraceSummary) => e.kind === "stop")
    check(stops.length === 3 && stops.every(e => e.blocked && e.artifactViolations?.includes("items")), "Missing observed blocks")
    for (const [n,stop] of stops.entries()) await api({
      action:"annotate", id:stop.id, rule:"items", family:"artifact",
      expected:n === 1 ? "violation" : "pass", tag:n === 1 ? "useful" : "incorrect"
    })
    const index = await api()
    const labels = []
    const before = calls
    let requests = 0
    for (const {session} of stops) {
      const records: TraceEvent[] = (await api(undefined,session)).events
      const stop = records.at(-1)!
      const leaf = stop.rules!.find(r => r.project)!
      const batch = projectBatch(stop,"items")
      const payload = { action:"replay", session, eventIds:records.map(r => r.id), mode:"offline", traversal:"both" }
      const original = await api(payload)
      const observed = original.events.at(-1)
      check(!original.requests && !original.missing && observed.changed === false &&
        observed.original.block === stop.reply?.block && !!observed.original.block &&
        Bun.deepEquals(observed.candidate.decisions, stop.decisions), "Lost a project-only block")
      const edits = [{ ...leaf, parents:["theme"] }]
      const routes = [{ id:"theme", match:"A project theme is changing.", body:"" }]
      const projects = [{ project:"items", body:batch.state, criteria:{ true:"purple", false:"green" } }]
      const changed = await api({ ...payload, edits, routes, projects })
      check(changed.missing && !changed.requests, "Edited questions received stale answers")
      const fresh = await api({ ...payload, edits, routes, projects,
        mode:"live", model:"primary", version:"fixture-v2", consent:true })
      const last = fresh.events.at(-1)
      check(!fresh.missing && !fresh.full.missing && Bun.deepEquals(fresh.pairs,["same","same"]) &&
        fresh.events[0].graph.some((g:{id:string}) => g.id === "theme") &&
        last.graph.some((g:{id:string}) => g.id === "theme") && !last.graph.some((g:{id:string}) => g.id === "@project") &&
        last.artifacts[0].findings[0].verdict === "pass" && !last.candidate.block, "Incorrect proposed decisions")
      labels.push(...evaluateLabels(fresh.events, index.annotations))
      requests += fresh.requests
    }
    const invocations = (await Bun.file(path("counter")).text()).trim().split("\n").length
    const improved = labels.filter(r => r.recorded !== r.expected && r.proposed === r.expected).length
    const regressed = labels.filter(r => r.recorded === r.expected && r.proposed !== r.expected).length
    // Each prompt batches the existing and proposed routes. Stop rechecks
    // the route, tests both verdicts together and scores the selected item.
    check(invocations === stops.length && requests === calls - before &&
      Bun.deepEquals(widths.slice(before), stops.flatMap(() => [2,1,2,1])),
      `Unexpected selector or model call (${invocations} selectors, ${requests} requests, ${calls - before} observed)`)
    check(labels.length === 3 && improved === 2 && regressed === 1, "Incorrect paired verdict counts")
    console.log({ conversations:stops.length, pairedEvents:index.events.length, requests, invocations, improved, regressed })
    // A project-only graph establishes its routing before Stop. File checks
    // still wait for Stop. A new route must be evaluated on earlier evidence.
    await Bun.file(path(".lint-anything/session/ready.md")).delete()
    const session_id = "only-items"
    const hook = (name:string, input:object) => run([process.execPath, "--no-env-file", hooks+name+".js", "codex"],
      {session_id, ...input})
    await hook("prompt", {hook_event_name:"UserPromptSubmit", prompt:"Update the color of the button."})
    for (const hook_event_name of ["PreToolUse","PostToolUse"]) await hook("tool",
      {hook_event_name, tool_name:"Edit", tool_input:{file_path:"theme.ts"}, tool_use_id:"a", tool_response:{success:true}})
    await hook("stop", {hook_event_name:"Stop", last_assistant_message:"I updated the button."})
    const only: TraceSummary = (await api()).events.find((e:TraceSummary) => e.kind === "stop" &&
      !stops.some(s => s.id === e.id))
    const records: TraceEvent[] = (await api(undefined,only.session)).events
    check(records.length === 4 && records.slice(0,-1).every(e => !e.decisions?.length &&
      e.rules?.length===2 && e.rules.some(r=>r.id==="@project") && e.rules.some(r=>r.project==="items")),
      "Expected three routing assessments without early file checks")
    const payload = {action:"replay", session:only.session, eventIds:records.map(r => r.id), traversal:"both"}
    const baseline = await api({...payload, mode:"offline"})
    check(baseline.events.every((e:{changed?:boolean}) => e.changed === false), "Lost empty assessments")
    const routes = [{id:"theme", match:"The project theme is changing.", body:""}]
    const live = {...payload, routes, mode:"live", consent:true, model:"primary"}
    const start = calls
    const error = await api(live).then(() => "", e => String(e))
    check(error.includes("Attach every new routing condition") && calls === start, "Detached route sent for scoring")
    const leaf = records.at(-1)!.rules!.find(r => r.project)!
    const result = await api({...live, edits:[{...leaf, parents:["theme"]}]})
    check(result.events.every((e:{graph?:{id:string}[]}) => e.graph?.some(g => g.id === "theme")) &&
      Bun.deepEquals(result.pairs,["same","same","same","same"]) && !result.missing &&
      (await Bun.file(path("counter")).text()).trim().split("\n").length === invocations + 1,
      "Incomplete routing for selector-only project")
    console.log({selectorOnly:result.pairs, requests:result.requests, observed:calls-start})
  } finally {
    server.kill()
  }
} finally {
  await fixture.close()
}
