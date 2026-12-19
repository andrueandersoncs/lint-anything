// AC 1.3, 3.1, 5.1–5.2. Build and pack first. Deterministic decisions check
// the provenance that reaches each real packaged hook and learning helper.
import { pkg, project } from "./hosts-project.ts"

const selected = "Always get an independent assessment before issuing an evaluation report.\n" +
  "```text\n" + "source evidence\n".repeat(140) + "```"
const rejected = "Publish the raw transcripts with the report."
const comment = "Yes, please include this in your review."
const refusal = "No, skip this suggestion."
const request = "Assess the export results."
const veto = "Do not learn from any part of this turn."
const positive = "Ask a second reviewer to inspect this report."
const principle = "Have another reviewer evaluate the findings before reporting."
const when = "Reporting an evaluation."
const annotation = (selection: string, annotation: string) =>
  ({text: selection, annotation, id: "PRIVATE_MARKER", source:{messageId:"PRIVATE_MARKER"}})
const prompt = ["# Response annotations:", "PRIVATE_MARKER", "<response-annotations>",
  JSON.stringify([annotation(selected, comment), annotation(rejected, refusal)]),
  "</response-annotations>", "## My request:", request].join("\n")

function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw Error(reason)
}
const calls: {state:string; questions:string[]}[] = []
const p = await project("codex", undefined, async (state, questions) => {
  calls.push({state, questions:questions.map(q => q.instructions)})
  const quote = state.includes("Always get an independent assessment")
  // Intentionally score the quoted 'always' as standing in the contextual
  // batch. A separate judgment on human words alone must rule it out.
  return questions.map(q => q.instructions.startsWith("Does the human forbid learning") && state.includes(veto) ||
    (quote || state.includes(positive)) &&
    /^(Session feedback|Standing instruction|Live practice|Live novelty|Support:|Task scope:|Live evidence:)/.test(q.instructions)
    ? .99 : .01)
})
const helper = (name: string, data: unknown) =>
  p.run([process.execPath, "--no-env-file", pkg + "/skills/lint-anything/scripts/" + name + ".js",
    ...(name==="prompt" ? ["codex"] : [])],data)
const rule = {id:"assessment",principle,when}
const quoted = (s:string) => s.includes("Always get an independent assessment")
try {
  const raw = await helper("prompt",{session_id:"synthetic",turn_id:"lesson",hook_event_name:"UserPromptSubmit",prompt})
  const context = JSON.parse(raw).hookSpecificOutput.additionalContext
  const token = context.match(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/)
  check(token && !quoted(context),"No scoped live invitation")
  const confirmed = calls.find(c => c.questions.length === 1 && c.questions[0]?.startsWith("Standing instruction"))
  check(confirmed && !quoted(confirmed.state) && confirmed.state.includes(comment),"Standing authority from a quote")
  const extracted = JSON.parse(await helper("review-session",{action:"extract",session:token[1],source:token[2],principles:[rule]}))
  check(extracted.leads?.length===1,"Lost the paired selection during extraction")
  const [lead] = extracted.leads
  const examples = ["I skipped the second review.", "A second reviewer checked the numbers."].map((text,i)=>({
    events:[{kind:"prompt",text:"Report the quota assessment."},{kind:"stop",text}],
    expect:["inconclusive",i ? "pass":"violation"]
  }))
  const outcome = await helper("review-session",{action:"record",session:lead.session,source:lead.source,
    id:rule.id,principle,scope:when,examples})
  const saved = await Bun.file(p.path(".lint-anything/candidates/session/assessment.md")).text()
  check(outcome.includes("Inactive.") && ![comment,refusal,rejected,token[2],lead.source,"PRIVATE_MARKER"].some(t=>saved.includes(t))
    && !quoted(saved),"Raw selection persisted or turned into standing authority")
  const stages = ["Match [ready]", "Session feedback:", "Live novelty:", "Support:", "Task scope:", "Live evidence:"]
  for (const stage of stages) {
    const call = calls.find(c=>c.questions.some(q=>q.startsWith(stage)))
    check(call && call.state.includes("quoted prior assistant text"),"Missing provenance for "+stage)
    const parsed = JSON.parse(call.state.split("\n")[1]!)
    const value = Array.isArray(parsed) ? parsed.at(-1) : parsed
    check((value.latest ?? value.human ?? value.text)===[comment,refusal,request].join("\n") &&
      Bun.deepEquals(value.annotations,[{comment,assistantSelection:selected},{comment:refusal,assistantSelection:rejected}]),
      "Mixed selections or incorrect human attribution at "+stage)
  }
  const file = p.path("archive.jsonl")
  await Bun.write(file,[
    {type:"session_meta",payload:{id:"archived",cwd:p.cwd}},
    {type:"event_msg",payload:{type:"user_message",message:prompt}}
  ].map(row=>JSON.stringify({timestamp:"2026-01-01T00:01:00Z",...row})).join("\n"))
  const consent = {consent:true,discovery:true,repository:p.cwd,from:"2026-01-01T00:00:00Z",
    until:"2026-01-01T01:00:00Z",files:[file]}
  for (const contextConsent of [false,true]) {
    const start = calls.length
    const report = JSON.parse(await helper("history",{...consent,contextConsent}))
    check(report.counts.assessed===3 && !report.seeds.length && calls.slice(start).every(c=>!quoted(c.state) &&
      !c.state.includes(rejected)), "Selection sent without its own approval")
  }
  const approved = JSON.parse(await helper("history",{...consent,selectionConsent:true}))
  const [seed] = approved.seeds
  check(approved.counts.assessed===3 && approved.seeds.length===1 && seed.untrustedExcerpt===comment &&
    Bun.deepEquals(seed.untrustedAnnotations,[{comment,assistantSelection:selected}]),"Merged or missing historical pairs")
  const search = JSON.parse(await helper("history",{consent:true,repository:p.cwd,collection:approved.collection,
    principles:[{...rule,seed:seed.incident}]}))
  check(search.leads.length===1 && search.leads[0].untrustedExcerpt===comment &&
    Bun.deepEquals(search.leads[0].untrustedAnnotations,seed.untrustedAnnotations),"Lost quote in corroboration")
  // People often leave the same short comment on two distinct selections.
  // Both must survive de-duplication without yielding two observations.
  await Bun.write(file,(await Bun.file(file).text()).replace(refusal,comment))
  const repeated = JSON.parse(await helper("history",{...consent,selectionConsent:true}))
  check(repeated.counts.duplicates===1 && repeated.seeds.length===1 &&
    Bun.deepEquals(repeated.seeds[0].untrustedAnnotations,[{comment,assistantSelection:selected},
      {comment,assistantSelection:rejected}]),"Repeated comments dropped context or created an extra vote")
  // Both turns would independently earn support. A veto in either a
  // sibling comment or the request must exclude only the first turn.
  let restricted = 0
  for (const field of [request, refusal]) {
    const limited = prompt.replace(comment, positive).replace(field, veto)
    const next = positive + " Include the data appendix."
    await Bun.write(file, [
      {type:"session_meta",payload:{id:"restricted",cwd:p.cwd}},
      {type:"event_msg",payload:{type:"user_message",message:limited}},
      {type:"event_msg",payload:{type:"agent_message",phase:"final_answer",message:"PRIVATE_MARKER"}},
      {type:"event_msg",payload:{type:"user_message",message:next}}
    ].map((row,i)=>JSON.stringify({timestamp:"2026-01-01T00:0"+i+":00Z",...row})).join("\n"))
    for (const selectionConsent of [false,true]) for (const discovery of [false,true]) {
      const start = calls.length
      const report = JSON.parse(await helper("history",{...consent,contextConsent:true,selectionConsent,discovery}))
      const accepted = discovery ? report.seeds : report.leads
      const [limit,...rest] = calls.slice(start)
      check(limit && limit.state.includes(veto) && limit.state.includes(positive) && !quoted(limit.state) &&
        !limit.state.includes(rejected) && rest.every(c=>!c.state.includes(veto) && !quoted(c.state)),
        "Restriction check missing or mixed with quoted context")
      check(report.counts.assessed===1 && report.counts.withPrior===0 && report.counts.excluded===3 &&
        accepted.length===1 && accepted[0].untrustedExcerpt===next, "Turn-wide limit lost or applied to another turn")
      if (discovery) {
        const result = JSON.parse(await helper("history",{consent:true,repository:p.cwd,collection:report.collection,
          principles:[{...rule,seed:accepted[0].incident}]}))
        check(result.assessed===1 && result.leads.length===1 && result.leads[0].untrustedExcerpt===next,
          "Excluded evidence reached corroboration")
      }
      restricted++
    }
  }
  const discussion = await Bun.file(import.meta.dir+"/../../docs/design-session.md").text()
  const messages = [...discussion.matchAll(/^## Message (4|9|12) User\n\n`{4}text\n([\s\S]*?)\n`{4}\n/gm)]
  let pairs = 0
  for (const [, id, message] of messages) {
    const start = calls.length
    await helper("prompt",{session_id:"published-"+id, turn_id:id, hook_event_name:"UserPromptSubmit",prompt:message})
    const items: {text:string;annotation:string}[] = JSON.parse(message!.split("\n").find(l=>l.startsWith("[{"))!)
    const expected = items.map(r => ({comment:r.annotation.trim(),assistantSelection:r.text}))
    const human = [...items.map(r=>r.annotation.trim()),message!.split("## My request:\n")[1]!.trim()].join("\n")
    for(const stage of ["Match [ready]", "Session feedback:"]) {
      const call = calls.slice(start).find(c => c.questions.some(q=>q.startsWith(stage)))
      check(call,"Missing stage "+stage+" for published message "+id)
      const parsed = JSON.parse(call.state.split("\n")[1]!)
      const data = Array.isArray(parsed) ? parsed.at(-1) : parsed
      check((data.latest ?? data.text)===human && Bun.deepEquals(data.annotations,expected),
        "Changed agreement or attribution on published message "+id)
    }
    pairs += expected.length
  }
  check(pairs===51,"Missing published annotations")
  console.log({liveStages:stages.length,selectionCharacters:selected.length,standingAuthority:false,active:false,
    unapprovedSelections:0,approvedHumanFields:approved.counts.assessed,approvedSeeds:approved.seeds.length,
    corroborated:search.leads.length,repeatedCommentSelections:repeated.seeds[0].untrustedAnnotations.length,
    publishedLivePairs:pairs,restrictedTurnChecks:restricted})
} finally {
  await p.close()
}
