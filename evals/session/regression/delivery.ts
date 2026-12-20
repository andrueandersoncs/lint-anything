// Installed end-to-end gate. Run after packing the current checkout.
import { unlink } from "node:fs/promises"
import { pkg, project } from "../hosts-project.ts"
import { serialize } from "../../../session/rules.ts"
import type { Rule } from "../../../session/types.ts"
import type { TraceEvent } from "../../../timeline/trace-types.ts"
import type { Proposal } from "../../../timeline/trace-refinement.ts"

function check(ok: unknown, message:string): asserts ok {
  if (!ok) throw Error(message)
}
let calls = 0
const p = await project("codex",undefined,async (state, qs) => {
  calls++
  return qs.map(q => {
    const text = q.instructions
    if (text.startsWith("Match [parent]")) return .99
    if (text.startsWith("Match [")) return state.includes("Discuss") || state.includes("withdraw") ? .01 : .99
    if (text.startsWith("Compatible [")) return .99
    if (text.startsWith("Violation [")) return state.includes("BAD") && !state.includes("fixed") ? .99 : .01
    if (/^(Compliance|Resolved) \[/.test(text)) return state.includes("fixed") ? .99 : .01
    return .01
  })
})
const server = Bun.spawn([process.execPath,"--no-env-file",pkg+"/timeline/server.ts"],
  {cwd:p.cwd,env:p.env,stdout:"pipe",stderr:"inherit"})
try {
  const line = new TextDecoder().decode((await server.stdout.getReader().read()).value)
  const url = new URL(line.match(/http:\/\/127.0.0.1:\d+\/#view=[\w-]+/)![0])
  async function api<T>(body?: object, query=""):Promise<T> {
    const response = await fetch(url.origin+"/traces"+query,{headers:{"x-lint-anything":"timeline",
      "x-lint-anything-view":url.hash.slice(6),"content-type":"application/json"},
      ...body ? {method:"POST",body:JSON.stringify(body)} : {}})
    check(response.ok, "Trace request failed "+response.status)
    return await response.json() as T
  }
  const events = async () => (await api<{events:TraceEvent[]}>()).events
  const script = (file:string,event:string,session:string,data:object) =>
    p.run([process.execPath,"--no-env-file",pkg+"/skills/lint-anything/scripts/"+file+".js","codex"],
      {hook_event_name:event,session_id:session,...data})
  const prompt = (s:string,text:string) => script("prompt","UserPromptSubmit",s,{prompt:text})
  const stop = (s:string,text:string,retry=false) => script("stop","Stop",s,{last_assistant_message:text,stop_hook_active:retry})
  const tool = (s:string,post:boolean,id:string,success?:boolean) => script("tool",post?"PostToolUse":"PreToolUse",s,
    {tool_name:"Read",tool_use_id:id,tool_input:{file_path:"sample.md"},tool_response:{success}})
  const file = (id:string) => p.path(".lint-anything/session/"+id+".md")
  const write = (rule:Rule) => Bun.write(file(rule.id),serialize(rule))
  const rule:Rule = {id:"ready",match:"Formatting requested.",evidence:["prompt"],matchWindow:"turn",
    checkEvidence:["stop"], enforce:{event:"stop"},body:"Use the required reply format.",
    criteria:{true:"The response uses BAD formatting.",false:"The format is fixed."}}
  const router:Rule = {id:"result",match:"The read succeeded.",body:"",evidence:["result"]}
  const dependent:Rule = {...rule,id:"outcome",matchWindow:undefined,parents:["result"],body:"Report the read."}
  const ordinary:Rule = {...rule,id:"full",matchWindow:undefined,checkEvidence:undefined,body:"Report every tool result."}
  await p.setup()
  await api({action:"capture",enabled:true,days:1})
  for (const r of [rule,router,dependent,ordinary]) await write(r)
  await prompt("first","Use formatting.")
  await tool("first",false,"a")
  await tool("first",true,"a")
  await tool("first",false,"b")
  await tool("first",true,"b",true)
  const denied = await stop("first","BAD")
  check(denied.includes(rule.body) && !denied.includes(ordinary.body),"Lost or spurious intervention")
  await stop("first","fixed",true)
  const ids = await events()
  const records = (await api<{events:TraceEvent[]}>(undefined,"?session="+ids[0]!.session)).events
  for (const row of records.slice(2)) {
    check(row.graph?.find(n=>n.id==="ready")?.source==="reused","Missed intact prompt scores")
    check(row.graph?.find(n=>n.id==="outcome")?.source==="unavailable","Missing inherited dependency")
    check(!row.decisions?.some(d=>d.id!=="ready" && (d.resolves || ["pass","violation"].includes(d.verdict))),"Stale verdict")
  }
  const final = records.at(-1)!
  check(final.corrections?.join()==="ready" && final.passes?.join()==="ready","Lost independent correction")
  const parity = await api<{pairs:string[]}>({action:"replay",mode:"offline",traversal:"both",
    session:ids[0]!.session,eventIds:ids.map(e=>e.id)})
  check(parity.pairs.length===7 && parity.pairs.every(v=>v==="same"),"Cold replay mismatch "+parity.pairs)
  console.log("Localized invalidation and enforcement",parity.pairs.length,"prefixes, one intervention and one correction")
  await prompt("unpaired","Use formatting.")
  await tool("unpaired",false,"pending")
  const reply = await stop("unpaired","BAD")
  const session = (await events()).at(-1)!.session
  const unpaired = (await api<{events:TraceEvent[]}>(undefined,"?session="+session)).events.at(-1)!
  check(unpaired.incomplete && reply.includes(rule.body) && !reply.includes(ordinary.body) &&
    unpaired.graph?.find(n=>n.id==="ready")?.source==="reused" &&
    unpaired.decisions?.filter(d=>d.id!=="ready").every(d=>d.verdict==="inconclusive"),
    "An unreturned tool suppressed an independent verdict or earned stale credit")
  for (const r of [router,dependent,ordinary]) await unlink(file(r.id))
  await api({action:"clear"})
  const same = () => prompt("window","Use formatting.")
  await same()
  await stop("window","fixed")
  await same()
  await stop("window","fixed")
  await prompt("window","Discuss formatting.")
  await stop("window","BAD")
  const history = await events()
  const window = (await api<{events:TraceEvent[]}>(undefined,"?session="+history[0]!.session)).events
  check(window[2]?.graph?.[0]?.source==="reused" && window[4]?.graph?.[0]?.source==="asked" &&
    !window[5]?.blocked && !window[5]?.passes?.length,"Turn scope reversal reused a stale decision")
  const cross = await api<{pairs:string[]}>({action:"replay",mode:"offline",traversal:"both",
    session:history[0]!.session,eventIds:history.map(e=>e.id)})
  check(cross.pairs.length===6 && cross.pairs.every(v=>v==="same"),"Cross-turn replay mismatch")
  console.log("Cross-turn reuse", cross.pairs.length, "prefixes")
  async function expectSource(reason:string, source:string) {
    await same()
    const rows = (await api<{events:TraceEvent[]}>(undefined,"?session="+history[0]!.session)).events
    check(rows.at(-1)?.graph?.find(n=>n.id==="ready")?.source===source, reason)
  }
  await expectSource("Reused changed text","asked")
  await stop("window","fixed")
  p.env.LINT_ANYTHING_MODEL = "second"
  await expectSource("Reused across models","asked")
  await script("tool","Interrupt","window",{})
  await expectSource("Reused canceled scores","asked")
  await stop("window","fixed")
  p.env.LINT_ANYTHING_MODEL = "fixture"
  const parent:Rule = {id:"parent",body:"",match:"The user wants a format.",matchWindow:"turn",evidence:["prompt"]}
  await write(parent)
  await write({...rule,parents:[parent.id]})
  await expectSource("Reused changed hierarchy","asked")
  await stop("window","fixed")
  await expectSource("Lost unchanged child scores","reused")
  await stop("window","fixed")
  await write({...parent,match:"The user specifies formatting."})
  await expectSource("Reused changed ancestor","asked")
  await stop("window","fixed")
  await unlink(file(parent.id))
  console.log("Invalidated model, interruption and ancestor changes")
  await api({action:"clear"})
  const broad:Rule = {...rule,matchWindow:undefined,evidence:undefined}
  await write(broad)
  async function sample(id:string,text:string,reply:string) {
    await prompt(id,text)
    await stop(id,reply)
  }
  async function proposals() {
    const before = calls
    const result = await api<{proposals:Proposal[]}>({action:"refinements"})
    check(before===calls && await Bun.file(file("ready")).text()===serialize(broad),"Optimization changed state or called a model")
    return result.proposals
  }
  await sample("one","Format findings.","fixed")
  await sample("two","Discuss formatting.","ok")
  check(!(await proposals()).length,"Accepted without independent evidence")
  await sample("heldout","Format the report.","BAD")
  const found = await proposals()
  check(found.length===1 && found[0]!.saved===3,"Expected independently replayed scope improvement")
  await sample("reversal","Format the summary.","withdraw")
  check(!(await proposals()).length,"Missed counterexample")
  await api({action:"clear"})
  await write(parent)
  broad.parents=[parent.id]
  await write(broad)
  await sample("nested-one","Format the document.","fixed")
  await sample("nested-two","Discuss formats.","ok")
  await sample("nested-three","Format a result.","fixed")
  const nested = await proposals()
  check(nested.length===1 && nested[0]?.saved===3,"Lost child proposal under a stable parent")
  await write({...parent,evidence:["result"]})
  check(!(await proposals()).length,"Proposed narrowing across changed parent evidence")
  console.log("Autonomous proposals",found.length,"verified, rejected on later counterexample")
} finally {
  server.kill()
  await server.exited
  await p.close()
}
