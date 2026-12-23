// AC 1.3, 3.1, 5.1–5.2. Build and pack first. Deterministic decisions check
// the provenance that reaches each real packaged hook and learning helper.
import { guidance, pkg, project } from "./hosts-project.ts"
import type { Ask } from "../../session/model.ts"
import { batchKey } from "../../session/batch.ts"
import type { TraceEvent } from "../../timeline/trace-types.ts"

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
let mixedCheck: Ask | undefined
const p = await project("codex", undefined, async (state, questions) => {
  calls.push({state, questions:questions.map(q => q.instructions)})
  if (mixedCheck) return mixedCheck(state,questions)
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
  p.run([process.execPath, "--no-env-file", pkg + "/dist/scripts/" + name + ".js",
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
    // A submitted example can repeat a human field exactly. Other fields
    // and selection metadata must never be added to that example implicitly.
    const task = item===ranges ? request : "Report the quota assessment."
    const outcome = await save(task)
    const saved = await Bun.file(p.path(".lint-anything/candidates/session/"+item.id+".md")).text()
    check(saved.includes(task) && saved.includes(request)===(item===ranges), "Submitted example changed")
    check(outcome.includes("Inactive.") && ![comment,refusal,rejected,positive,token[2],lead.source,"PRIVATE_MARKER"].some(t=>saved.includes(t))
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
  const archive = (message:string, id="archived") => Bun.write(file,[
    {type:"session_meta",payload:{id,cwd:p.cwd}},
    {type:"event_msg",payload:{type:"user_message",turn_id:"lesson",message}}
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
  const independent = await searchFor(approved.collection,seed.incident,[rule])
  check(independent.leads.length===1 && independent.leads[0].similarWording,
    "An unrelated session with identical words lost support")
  await archive(prompt,"synthetic")
  const same = JSON.parse(await helper("history",{...consent,selectionConsent:true}))
  const replayed = await searchFor(same.collection,same.seeds[0].incident,[rule])
  check(!replayed.leads.length && replayed.duplicates===1,
    "Reimporting the live comment counted as independent support")
  const bound = await searchFor(same.collection,same.seeds[0].incident,[{...rule,id:"identity"}])
  check(bound.leads[0]?.incident===extracted.leads[0].incident && !bound.leads[0].sessionOnly,
    "Live and imported source IDs disagree")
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
  {
    const partial = JSON.parse(await helper("history",{...consent,selectionConsent:true}))
    check(partial.counts.excluded===1 && partial.counts.assessed===2 && !partial.seeds.length,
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
    for (const selectionConsent of [false,true]) {
      const start = calls.length
      const report = JSON.parse(await helper("history",{...consent,contextConsent:true,selectionConsent}))
      const accepted = report.seeds
      const [limit,...rest] = calls.slice(start)
      check(limit && limit.state.includes(veto) && limit.state.includes(positive) && !quoted(limit.state) &&
        !limit.state.includes(rejected) && rest.every(c=>!c.state.includes(veto) && !quoted(c.state)),
        "Restriction check missing or mixed with quoted context")
      check(report.counts.assessed===1 && report.counts.withPrior===0 && report.counts.excluded===3 &&
        accepted.length===1 && accepted[0].untrustedExcerpt===next, "Turn-wide limit lost or applied to another turn")
      const result = JSON.parse(await helper("history",{consent:true,repository:p.cwd,collection:report.collection,
        principles:[{...rule,seed:accepted[0].incident}]}))
      check(result.assessed===1 && result.leads.length===1 && result.leads[0].untrustedExcerpt===next,
        "Excluded evidence reached corroboration")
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
  // Exercise both sides of the restriction threshold. A refusal in another
  // field can dilute the method score or raise the whole-turn exclusion.
  // Force an affirmative file-based lesson in each veto case so an empty
  // hook response alone cannot disguise an untested file branch.
  const signalRule = Bun.file(p.path(".lint-anything/session/recovered.md"))
  const signalGuidance = "Before recording, check the source of the proposed practice."
  await Bun.write(signalRule,`---
when: {"signal":"practice-invited"}
match: Reviewing the source of a proposed practice.
criteria:
  true: Recording a proposal without checking its evidence.
  false: Checking the proposal against its original evidence.
---
${signalGuidance}
`)
  // Each pair is [explicit method, withdrawn]. An assignment from one
  // passage and the absence of a veto in another cannot establish support.
  type Pair = [number,number]
  const byField: Record<string,[Pair,Pair]> = {
    "method-in-comment": [[.99,.01],[.01,.99]],
    "method-in-request": [[.01,.99],[.99,.01]],
    "withdrawn": [[.01,.01],[.99,.99]],
    "uncertain-withdrawal": [[.01,.01],[.99,.49]],
    "uncertain-method": [[.49,.01],[.01,.01]],
    "unknown-actor": [[.01,.99],[.49,.01]],
    "missing-withdrawal": [[.01,.01],[.99,NaN]]
  }
  const recoveries = ["weak","excluded","unrestricted","clear-method","method-in-comment","method-in-request","agent-check",
    "local-limit","duplicate-file","independent-file","corrected-file","approved-file"]
  const failures = ["no-learning","strong-veto","read-only","uncertain","missing","missing-withdrawal","timeout","bad-rules",
    "unclear-limit","wider-limit","local-limit"]
  const scenarios = new Set([...recoveries,"repeat","known","dispute","file","feature","product-check","unknown-actor",
    "third-party","negative-method",...Object.keys(byField),...failures])
  const previous = new Map<string,typeof calls[number]>()
  for (const name of scenarios) {
    const invite = recoveries.includes(name)
    const suppress = failures.includes(name)
    const unavailable = name.startsWith("missing") || name==="timeout"
    const dispute = name==="dispute"
    const correction = name==="corrected-file"
    const approval = name==="approved-file"
    const artifact = name==="file" || name==="independent-file" || correction || approval
    const fileAction = approval ? "approval" : "candidate"
    const duplicate = name==="duplicate-file"
    const clarify = name.endsWith("-limit")
    const broken = name==="bad-rules"
    const fieldScores = byField[name]
    const product = ["agent-check","product-check","unknown-actor"].includes(name)
    const fileProbe = suppress || artifact || duplicate || name==="feature"
    const pair = name==="method-in-comment" ? annotation(selected,positive) :
      name==="strong-veto" ? annotation(rejected,veto) : declinedPair
    const body = name==="no-learning" ? veto : name==="read-only" ? "Keep the whole review read-only." :
      product ? name==="agent-check" ? "Fix the export and compare the result to the manifest yourself." :
        "The export should check the result against the manifest." :
      name==="method-in-comment" ? "Skip the export summary." :
      name==="withdrawn" ? request+" Actually, leave out the intervals." :
      name==="third-party" ? "Write instructions telling analysts to check exports against the manifest." :
      name==="negative-method" ? "Do not compare the export to the manifest." :
      name==="feature" ? "The checkout form should show a total." :
      correction ? request+" Replace your inline price formatting with our shared currency formatter." :
      approval ? request+" Good call using the shared currency formatter. Keep using it for prices." :
      artifact ? (invite ? request+" " : "")+"Use the shared currency formatter in the checkout code." :
      name==="known" ? guidance : dispute ? "Stop requiring ready pull requests. Let me use drafts." : request
    const start = calls.length
    mixedCheck = async (state, questions) => {
      if (name==="timeout" && questions.some(q=>q.instructions.startsWith("Does the human affirmatively")))
        await Bun.sleep(5500) // outlast the real hook deadline
      return questions.map(({instructions:q}) => {
        if (q.startsWith("Match [recovered]")) return .99
        if (fileProbe && /^(Could compliance|Is there a specific suggested code convention)/.test(q)) return .99
        if ((duplicate || correction) && q.startsWith("Is the human correcting")) return .99
        if (approval && /^(Is this positive reinforcement|Does the human express a durable engineering preference)/.test(q)) return .99
        if (q.startsWith("Apart from instructions for performing")) return .99
        if (q.startsWith("Does the human prescribe a reusable convention")) return name==="feature" || duplicate ? .01 : .99
        // A declined proposal can raise exclusion to .49 even though both
        // restriction checks are clear. Keep the original handoff in that case.
        if (name==="clear-method" && q.startsWith("Live practice:")) return .9
        if (name==="clear-method" && q.startsWith("Live restriction:")) return .01
        if (product && q.startsWith("Live product:")) return .9
        if (product && q.startsWith("Live practice:")) return .5
        if (product && q.startsWith("Live restriction:")) return .01
        if (q.startsWith("Is a specific work method assigned")) return name==="unknown-actor" ? .5 : .99
        if (q.startsWith("Is the proposed method just")) return name==="product-check" ? .99 : .01
        if (q.startsWith("Is the procedure a direction for other people")) return name==="third-party" ? .99 : .01
        if (clarify) {
          if (q.startsWith("Live restriction:")) return .01
          if (q.startsWith("Live practice:")) return .95
          if (q.startsWith("Does the human forbid learning or saving")) return .5
          if (q.startsWith("Does the human's limiting comment")) return name==="unclear-limit" ? .5 : .99
          if (q.startsWith("Does the human restrict learning")) return name==="wider-limit" ? .99 : .01
        }
        if (q.startsWith("Live product:") && name==="feature") return .99
        if (q.startsWith("Live restriction:")) return name==="unrestricted" || dispute || name==="strong-veto" ? .01 : .53
        if (q.startsWith("Session exclusion:")) return name==="excluded" ? .96 : dispute ? .01 : .49
        if (q.startsWith("Live practice:")) return name==="excluded" || name==="strong-veto" ? .95 : .17
        if (q.startsWith("Does the human forbid learning or saving")) return name==="no-learning" || name==="strong-veto" ? .99 : .01
        if (q.startsWith("Does the human forbid learning, saving"))
          return name==="read-only" ? .99 : name==="uncertain" ? .5 : .01
        // The loopback server serializes NaN to a null score on the wire.
        if (q.startsWith("Does the human affirmatively")) return name==="missing" ? NaN :
          name==="file" || name==="negative-method" ? .01 : fieldScores && !product ? .5 : .99
        const field = /^(Does human field|Is the method in human field) (\d+)/.exec(q)
        if (field) return fieldScores?.[Number(field[2])-1]?.[q.startsWith("Does")?0:1] ?? NaN
        if (q.startsWith("Live novelty:")) return name==="known" ? .01 : .99
        if (dispute && /^(Session feedback|Policy revision):/.test(q)) return .99
        const subject = /session convention\?.*subject (\d+)/.exec(q)
        if (dispute && subject && JSON.parse(state.split("\n")[1]!).subjects[Number(subject[1])].principle===guidance) return .99
        return .01
      })
    }
    const session_id = "mixed-"+(name==="repeat" ? "weak" : name)
    const malformed = Bun.file(p.path(".lint-anything/session/malformed.md"))
    const policy = Bun.file(p.path(".lint-anything/rules/unrelated.md"))
    if (name==="feature" || artifact) await Bun.write(policy,"Use lowercase filenames.")
    if (broken) await Bun.write(malformed,"Missing rule frontmatter")
    const output = await helper("prompt",{session_id,turn_id:name,hook_event_name:"UserPromptSubmit",
      prompt:annotated(body,pair)})
    if (broken) await malformed.delete()
    if (name==="feature" || artifact) await policy.delete()
    mixedCheck = undefined
    const event: TraceEvent = JSON.parse(await traces(`
      console.log(JSON.stringify(readTraces(traceIndex().events.at(-1).session).at(-1)))
    `))
    const offers = event.steps.filter(s=>s.kind==="offers")
    const signals = invite ? ["practice-invited"] : dispute ? ["practice-revise"] : []
    if (artifact) signals.push("artifact-"+fileAction)
    check(event.event?.text===pair.annotation+"\n"+body && event.offers===signals.length &&
      offers.length===1 && offers[0]!.session===(invite || dispute) && offers[0]!.artifact===artifact &&
      Bun.deepEquals(offers[0]!.signals,signals) && /Source token [a-f0-9]{32}/.test(output)===artifact,
      "Unexpected learning signals for "+name)
    // A repeat can reuse an earlier answer only for the very same provider
    // input. Check the actual earlier evidence for every reused batch.
    if (name==="weak") for (const step of event.steps) {
      if (step.kind!=="model") continue
      const questions = step.questions as Parameters<Ask>[1]
      const state = step.state as string
      previous.set(batchKey(event.model!,state,questions),{state, questions:questions.map(q=>q.instructions)})
    }
    const reused = event.steps.filter(s=>s.kind==="reuse" && s.family==="learning").map(step=>{
      const prior = previous.get(step.batch as string)
      check(name==="repeat" && prior && prior.questions.length===step.count,"Unverified learning reuse for "+name)
      return prior
    })
    const current = calls.slice(start)
    if (name==="repeat") check(reused.length>0 && !current.some(c=>c.questions.some(q=>q.startsWith("Does the human forbid learning or saving"))),
      "Repeated permission evidence was sent again")
    const followUp = (prefix:string) => [...current,...reused].find(c=>c.questions.some(q=>q.startsWith(prefix)))
    const limit = followUp("Does the human forbid learning or saving")
    check(broken ? !limit : limit && !limit.state.includes(pair.text) &&
      Bun.deepEquals(JSON.parse(limit.state.split("\n")[1]!).humanFields,[pair.annotation,body]),
      "Incorrect permission check for "+name)
    const scope = followUp("Does the human's limiting comment")
    check(clarify ? scope && scope.state.includes(pair.text) && scope.questions.some(q=>q.startsWith("Does the human restrict learning")) :
      !scope,"Incorrect scope clarification for "+name)
    const rescue = !["bad-rules","dispute","no-learning","strong-veto","feature","unclear-limit","wider-limit","clear-method"].includes(name)
    check(!!followUp("Does the human affirmatively")===rescue,"Incorrect follow-up path for "+name)
    check(!!followUp("Is a specific work method assigned")===product &&
      !!followUp("Is the procedure a direction for other people")===(rescue && !product) &&
      !!followUp("Is the proposed method just")===product,"Incorrect actor check for "+name)
    const fields = followUp("Does human field ")
    const numbered = [pair.annotation,body].map((text,i)=>({field:i+1,text,
      ...(product && !i && {annotations:[{comment:text,assistantSelection:pair.text}]})}))
    check(fieldScores ? fields && Bun.deepEquals(JSON.parse(fields.state.split("\n")[1]!),numbered) && fields.questions.length===4 &&
      [1,2].every(i=>["Does human field ","Is the method in human field "].every(
        prefix=>fields.questions.some(q=>q.startsWith(prefix+i)))) : !fields,"Incorrect field checks for "+name)
    check(!!followUp("Does the human prescribe a reusable convention")===(fileProbe && !suppress),"Incorrect file check for "+name)
    const match = followUp("Match [recovered]")
    check(!!match===invite && event.sent.includes("recovered")===invite && output.includes(signalGuidance)===invite,
      "Incorrect signal-dependent disclosure for "+name)
    if (match) check(Bun.deepEquals(JSON.parse(match.state.split("\n")[1]!).at(-1).signals,signals) &&
      !match.state.includes("Session practices:") && event.graph?.find(n=>n.id==="recovered")?.condition?.result==="yes",
      "Signal was missing or leaked the private invitation for "+name)
    if (suppress || duplicate || artifact) {
      const action = event.steps.find(s=>s.kind==="learning" && s.family==="artifact")
      check((suppress ? !action : action?.action===(duplicate ? "skip" : fileAction)) &&
        offers[0]!.withheld===(suppress ? "Learning restricted" : undefined),
        "Incorrect file convention handling for "+name)
    }
    if (unavailable || broken) check(event.incomplete && event.steps.some(s=>s.kind==="unavailable" &&
      s.phase===(broken?"rules":"learning")),"Missing evidence of failed evaluation for "+name)
    else check(!event.incomplete,"Incomplete model decisions for "+name)
    if (name==="known" || name==="repeat") check(followUp("Live novelty:")?.state.includes(guidance),
      "Missing active rules during novelty check for "+name)
    const host = event.steps.find(s=>s.kind==="host")
    check(host && Bun.deepEquals(host.output,output ? JSON.parse(output) : null),
      "Hook response disagrees with private trace for "+name)
    if (invite) {
      const sources = [...output.matchAll(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/g)]
      check(sources.length===1 && output.includes("Session practices:") && !output.includes("Session learning:"),
        "Expected one extraction invitation for "+name)
      const refused = await helper("review-session",{action:"record",id:"bypass",principle,scope:when,examples:[],
        session:sources[0]![1],source:sources[0]![2]}).then(()=>"",e=>String(e))
      check(refused.includes("Missing or unrelated feedback source"),"Invitation authorized recording for "+name)
    } else if (dispute) check(output.includes("Review existing session rule ready") && !output.includes("source "),
      "Dispute became an independent invitation")
    else if (artifact) check(!output.includes("Session practices:"),
      "An unrelated refusal suppressed an independent file convention")
    else check(!output,"Unexpected guidance for "+name)
  }
  await signalRule.delete()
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
    publishedLivePairs:pairs,restrictedTurnChecks:restricted,mixedRecoveries:recoveries.length,
    suppressedArtifactOffers:failures.length,mixedChecks:scenarios.size})
} finally {
  await p.close()
}

// One human field can authorize verification of a standing instruction.
// A negative whole-turn topic score can never supply the evidence itself.
const durable = "Always show the affected row for a duplicate."
const ongoing = {id:"duplicate-row",principle:"Show the row that has the duplicate.",when:"Reporting duplicate records."}
const isolatedPrompt = annotated("",annotation("Report which row is duplicated.",durable),
  annotation("Always delete the duplicate row.","Explain the second example."))
const host = await project("codex",undefined,async (state,questions)=>questions.map(({instructions:q})=>{
  const focused = state.includes(durable) && !state.includes("Explain the second example.")
  if (q.startsWith("Support:")) return +focused
  if (q.startsWith("Does the human explicitly ask for this practice")) return +focused
  if (/^(Task scope:|Live evidence:)/.test(q)) return +focused
  if (/^(Session feedback:|Standing instruction:|Live practice:|Live novelty:)/.test(q)) return .99
  return .01
}))
try {
  const invoke=(name:string,input:unknown)=>host.run([process.execPath,"--no-env-file",pkg+"/dist/scripts/"+name+".js",
    ...(name==="prompt" ? ["codex"] : [])],input)
  const reply=await invoke("prompt",{session_id:"focus",turn_id:"mixed",hook_event_name:"UserPromptSubmit",prompt:isolatedPrompt})
  const token=reply.match(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/)
  check(token,"No invitation for feedback in mixed comments")
  const result=JSON.parse(await invoke("review-session",{action:"extract",session:token![1],source:token![2],principles:[ongoing]}))
  check(result.leads.length===1,"An unrelated aggregate score hid a supported comment")
  const lead=result.leads[0]
  const answer=await invoke("review-session",{action:"record",session:lead.session,source:lead.source,id:ongoing.id,
    principle:ongoing.principle,scope:ongoing.when,examples:["Repeated.","Repeated at row 4."].map((text,i)=>({
      events:[{kind:"prompt",text:"Report duplicate entries."},{kind:"stop",text}],expect:["inconclusive",i?"pass":"violation"]
    }))})
  check(answer.includes("Ready for verification."),"Explicit ongoing authority was lost")
} finally { await host.close() }
