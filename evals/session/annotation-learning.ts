// AC 1.3, 3.1, 5.1–5.2. Build and pack first. Deterministic decisions check
// the provenance that reaches each real packaged hook and learning helper.
import { pkg, project } from "./hosts-project.ts"

const selected = "Always get an independent assessment before issuing an evaluation report.\n" +
  "```text\n" + "source evidence\n".repeat(140) + "```"
const rejected = "Publish the raw transcripts alongside the export totals."
const comment = "Yes, please include this in your review."
const refusal = "No, skip this suggestion."
const request = "Show uncertainty intervals next to the export totals."
const veto = "Do not learn from any part of this turn."
const contextualVeto = "That restriction applies to everything we discussed."
const waiver = "Actually, omit the first suggestion during this review."
const positive = "Ask a second reviewer to inspect this report."
const principle = "Have another reviewer evaluate the findings before reporting."
const when = "Reporting an evaluation."
const rule = {id:"assessment",principle,when}
const ranges = {id:"intervals",principle:"Include a range with each estimate.",when:"Summarizing export totals."}
const declined = {id:"publication",principle:"Distribute complete session logs.",when}
const crossed = {id:"misplaced",principle:"Request external validation of the result.",when:ranges.when}
const ambiguous = {id:"ambiguous",principle:"Check the report.",when:"Preparing results."}
const opposed = {id:"opposed",principle:"Have an outside reviewer publish a transcript.",when}
const waived = {id:"optional",principle:"Ask a reviewer to distribute the raw data.",when}
const annotation = (selection: string, annotation: string) =>
  ({text: selection, annotation, id: "PRIVATE_MARKER", source:{messageId:"PRIVATE_MARKER"}})
const annotated = (text:string, ...items:ReturnType<typeof annotation>[]) =>
  ["# Response annotations:", "PRIVATE_MARKER", "<response-annotations>", JSON.stringify(items),
    "</response-annotations>", "## My request:", text].join("\n")
const approvedPair = annotation(selected,comment)
const declinedPair = annotation(rejected,refusal)
const prompt = annotated(request,approvedPair,declinedPair)

function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw Error(reason)
}
const calls: {state:string; questions:string[]}[] = []
const quoted = (s:string) => s.includes("Always get an independent assessment")
const p = await project("codex", undefined, async (state, questions) => {
  calls.push({state, questions:questions.map(q => q.instructions)})
  const review = quoted(state) || state.includes(positive)
  const totals = state.includes(request)
  // Intentionally score the quoted 'always' as standing in the contextual
  // batch. A separate judgment on human words alone must rule it out.
  return questions.map(({instructions:q}) => {
    if (q.startsWith("Live restriction:") && (state.includes(veto) || state.includes(contextualVeto))) return .51
    if (q.startsWith("Does the human forbid learning, saving") && state.includes(contextualVeto)) return .99
    if (q.startsWith("Does the human forbid learning") && state.includes(veto)) return .99
    if (q.startsWith("Exception:") && quoted(state) && state.includes(waiver)) return .99
    // The whole turn and one field appear supportive. A sibling alone
    // reveals an objection. It must prevail even after a positive match.
    if (state.includes(refusal) && !review) {
      if (q.startsWith("Conflict:") && state.includes(opposed.principle)) return .99
      if (q.startsWith("Exception:") && state.includes(waived.principle)) return .99
    }
    if (q.startsWith("Does the draft enforce the same behavior")) return review ? .99 : .01
    // Simulate a false endorsement when separate fields are scored together.
    // The declined selection has no assent, and the review has no export scope.
    if (q.startsWith("Support:")) {
      if (state.includes(declined.principle)) return state.includes(rejected) && review ? .99 : .01
      if (state.includes(ranges.principle)) return totals ? .99 : .01
      if (state.includes(ambiguous.principle)) return review || totals ? .99 : .01
      return review ? .99 : .01
    }
    if (q.startsWith("Task scope:")) {
      if (state.includes(ranges.when)) return totals || state.includes(rejected) ? .99 : .01
      return review || totals ? .99 : .01
    }
    if (q.startsWith("Live evidence:")) return !state.includes(refusal) && (review || totals) ? .99 : .01
    if (q.startsWith("Live limits:")) return state.includes(refusal) && review && (totals || state.includes(positive)) ? .01 : .99
    return review && /^(Session feedback|Standing instruction|Live practice|Live novelty)/.test(q) ? .99 : .01
  })
})
const helper = (name: string, data: unknown) =>
  p.run([process.execPath, "--no-env-file", pkg + "/skills/lint-anything/scripts/" + name + ".js",
    ...(name==="prompt" ? ["codex"] : [])],data)
const traces = (code:string) => p.run([process.execPath,"--no-env-file","-e",
  `import {changeTrace,traceIndex,readTraces} from "./${pkg}/timeline/trace-store.ts";`+code])
try {
  await traces('changeTrace({action:"capture",enabled:true,days:1})')
  const raw = await helper("prompt",{session_id:"synthetic",turn_id:"lesson",hook_event_name:"UserPromptSubmit",prompt})
  const context = JSON.parse(raw).hookSpecificOutput.additionalContext
  const token = context.match(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/)
  check(token && !quoted(context),"No scoped live invitation")
  const confirmed = calls.find(c => c.questions.length === 1 && c.questions[0]?.startsWith("Standing instruction"))
  check(confirmed && !quoted(confirmed.state) && confirmed.state.includes(comment),"Standing authority from a quote")
  const extracted = JSON.parse(await helper("review-session",{action:"extract",session:token[1],source:token[2],
    principles:[rule,ranges,declined,crossed,ambiguous,opposed,waived]}))
  check(extracted.conflicts.includes(opposed.id) && extracted.exceptions.includes(waived.id),
    "Whole-turn support overrode an isolated live objection")
  check(extracted.leads?.length===2 && [declined,crossed,ambiguous].every(r=>extracted.review.includes(r.id)),
    "Accepted a declined, cross-field or ambiguous practice")
  const record = async (item:typeof rule, lead:{group:string;session:string;source:string}) => {
    check(lead?.group===item.id,"No scoped lead for "+item.id)
    const replies = item===ranges ? ["5 files.", "4 to 6 files."] :
      ["I skipped the second review.", "A second reviewer checked the numbers."]
    const save = (task:string) => helper("review-session",{action:"record",session:lead.session,source:lead.source,
      id:item.id,principle:item.principle,scope:item.when,examples:replies.map((text,i)=>({
        events:[{kind:"prompt",text:task},{kind:"stop",text}],expect:["inconclusive",i ? "pass":"violation"]
      }))})
    if (item===ranges || item.id==="validation") {
      const error = await save(request).then(()=>"", e=>String(e))
      check(error.includes("Paraphrase"),"Accepted a verbatim human field as a shared example")
    }
    const outcome = await save(item===ranges ? "Summarize the export statistics." : "Report the quota assessment.")
    const saved = await Bun.file(p.path(".lint-anything/candidates/session/"+item.id+".md")).text()
    check(outcome.includes("Inactive.") && ![comment,refusal,rejected,request,positive,token[2],lead.source,"PRIVATE_MARKER"].some(t=>saved.includes(t))
      && !quoted(saved),"Raw selection persisted or turned into standing authority")
  }
  for (const item of [rule,ranges]) await record(item,extracted.leads.find((l:{group:string})=>l.group===item.id))
  const stages = ["Match [ready]", "Session feedback:", "Live novelty:", "Support:", "Live limits:"]
  for (const stage of stages) {
    const call = calls.find(c=>c.questions.some(q=>q.startsWith(stage)) && c.state.includes(refusal))
    check(call && call.state.includes("quoted prior assistant text"),"Missing provenance for "+stage)
    const parsed = JSON.parse(call.state.split("\n")[1]!)
    const value = Array.isArray(parsed) ? parsed.at(-1) : parsed
    check((value.latest ?? value.human ?? value.text)===[comment,refusal,request].join("\n") &&
      Bun.deepEquals(value.annotations,[{comment,assistantSelection:selected},{comment:refusal,assistantSelection:rejected}]),
      "Mixed selections or incorrect human attribution at "+stage)
  }
  const isolatedStages = ["Support:","Task scope:","Live evidence:"]
  for (const stage of isolatedStages) {
    const isolated = calls.filter(c=>c.questions.some(q=>q.startsWith(stage))).map(c=>JSON.parse(c.state.split("\n")[1]!))
    check(isolated.some(c=>c.human===comment && Bun.deepEquals(c.annotations,[{comment,assistantSelection:selected}])) &&
      isolated.some(c=>c.human===request && !c.annotations?.length), "Missing isolated evidence for "+stage)
  }
  const file = p.path("archive.jsonl")
  const archive = (message:string) => Bun.write(file,[
    {type:"session_meta",payload:{id:"archived",cwd:p.cwd}},
    {type:"event_msg",payload:{type:"user_message",message}}
  ].map(row=>JSON.stringify({timestamp:"2026-01-01T00:01:00Z",...row})).join("\n"))
  await archive(annotated(request,declinedPair,approvedPair))
  const consent = {consent:true,discovery:true,repository:p.cwd,from:"2026-01-01T00:00:00Z",
    until:"2026-01-01T01:00:00Z",files:[file]}
  const searchFor = (collection:string,incident:string,items:(typeof rule)[]) =>
    helper("history",{consent:true,repository:p.cwd,collection,
      principles:items.map(item=>({...item,seed:incident}))}).then(s=>JSON.parse(s))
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
  const copied = await searchFor(approved.collection,seed.incident,[rule])
  check(!copied.leads.length && copied.copied===1,"Reimporting the live comment counted as independent support")
  const historical = {id:"validation",principle:"Get an outside check of conclusions.",when}
  const search = await searchFor(approved.collection,seed.incident,[historical])
  check(search.leads.length===1 && search.leads[0].untrustedExcerpt===comment &&
    Bun.deepEquals(search.leads[0].untrustedAnnotations,seed.untrustedAnnotations),"Lost quote in corroboration")
  await record(historical,search.leads[0])
  await archive(annotated(request, approvedPair, annotation("A separate suggestion.", positive)))
  const competing = JSON.parse(await helper("history",{...consent,selectionConsent:true}))
  const disputed = await searchFor(competing.collection,competing.seeds[0].incident,[{...rule,id:"competing"}])
  check(competing.seeds.length===2 && !disputed.leads.length && disputed.review.includes("competing"),
    "History selected an arbitrary comment from two supporting sources")
  await archive(annotated(request, approvedPair, annotation("Another topic.", veto + " ".repeat(2) + "x".repeat(1000))))
  for (const discovery of [true,false]) {
    const partial = JSON.parse(await helper("history",{...consent,discovery,selectionConsent:true}))
    check(partial.counts.excluded===1 && partial.counts.assessed===2 && !(partial.seeds ?? partial.leads).length,
      "An excluded sibling allowed learning from a partial turn")
  }
  // People often leave the same short comment on two distinct selections.
  // Both must survive de-duplication without yielding two observations.
  await archive(prompt.replace(refusal,comment))
  const repeated = JSON.parse(await helper("history",{...consent,selectionConsent:true}))
  check(repeated.counts.duplicates===1 && repeated.seeds.length===1 &&
    Bun.deepEquals(repeated.seeds[0].untrustedAnnotations,[{comment,assistantSelection:selected},
      {comment,assistantSelection:rejected}]),"Repeated comments dropped context or created an extra vote")
  await archive(prompt.replace(request,waiver))
  const amended = JSON.parse(await helper("history",{...consent,selectionConsent:true}))
  const exception = await searchFor(amended.collection,amended.seeds[0].incident,[{...rule,id:"waived"}])
  check(!exception.leads.length && exception.exceptions.length===1,"Missed waiver across historical fields")
  // A single annotation and a request share one discovery record. Even
  // when authorized, the selection cannot supply intent or scope for the request.
  await archive(annotated(positive,declinedPair))
  const archivedRequest = {id:"second-opinion",principle:"Seek a second assessment.",when}
  for (const selectionConsent of [true,false]) {
    const start = calls.length
    const mixed = JSON.parse(await helper("history",{...consent,selectionConsent}))
    check(mixed.seeds.length===1,"Missing historical request")
    const result = await searchFor(mixed.collection,mixed.seeds[0].incident,[archivedRequest,declined,crossed,opposed,waived])
    check(result.conflicts.includes(opposed.id) && result.exceptions.some((e:{id:string})=>e.id===waived.id),
      "Whole-turn support overrode an isolated historical objection")
    check(result.leads.length===1 && result.leads[0].group===archivedRequest.id &&
      result.leads[0].untrustedExcerpt===positive && !result.leads[0].untrustedAnnotations,
      "A declined quote supplied support or scope to a different historical field")
    if (!selectionConsent) {
      await record(archivedRequest,result.leads[0])
      check(!JSON.stringify([mixed,result,...calls.slice(start)]).includes(rejected),
        "A later search or record recovered a selection without consent")
    }
  }
  const recorded: {rule:string;passageKind:string;passageNumber?:number;observation:string;selections?:string[]}[] =
    JSON.parse(await traces(`
      const sessions = new Set(traceIndex().events.map(e=>e.session))
      const steps = [...sessions].flatMap(readTraces).flatMap(e=>e.steps)
      console.log(JSON.stringify(steps.filter(s=>s.kind==="lifecycle" && s.action==="recorded")))
    `))
  check(recorded.length===4,"Missing or extra recorded evidence")
  for (const [item,observation,number] of [[rule,comment,1],[historical,comment,2],
    [ranges,request,undefined],[archivedRequest,positive,undefined]] as const) {
    const step = recorded.find(s=>s.rule===item.id)
    check(step && step.passageKind===(number ? "comment":"request") &&
      step.passageNumber===number && step.observation===observation &&
      Bun.deepEquals(step.selections ?? [],number ? [selected] : []),
      "Incorrect private observation or mispaired quote for "+item.id)
  }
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
  for (const [index,limit] of [veto,contextualVeto].entries()) {
    const output = await helper("prompt",{session_id:"veto-"+index,turn_id:"limited",
      hook_event_name:"UserPromptSubmit",prompt:annotated(limit,approvedPair)})
    check(!output.includes("source "),"A live veto issued a source")
  }
  const vetoed = await traces(`
    const events = [...new Set(traceIndex().events.map(e=>e.session))].flatMap(readTraces)
    console.log(events.filter(e=>e.steps.some(s=>s.kind==="offers" && s.withheld==="Learning restricted" &&
      !s.artifact && !s.session && !s.signals.length)).length)
  `)
  check(vetoed==="2","A confirmed follow-up veto failed to suppress both learning paths")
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
  console.log({liveStages:new Set([...stages,...isolatedStages]).size,selectionCharacters:selected.length,standingAuthority:false,active:false,
    recordedPassages:recorded.length,liveHeldForReview:extracted.review.length,
    liveExceptions:extracted.exceptions.length,liveConflicts:extracted.conflicts.length,
    unapprovedSelections:0,approvedHumanFields:approved.counts.assessed,approvedSeeds:approved.seeds.length,
    corroborated:search.leads.length,repeatedCommentSelections:repeated.seeds[0].untrustedAnnotations.length,
    publishedLivePairs:pairs,restrictedTurnChecks:restricted})
} finally {
  await p.close()
}
