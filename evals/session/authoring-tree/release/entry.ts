// Send the actual setup prompt to the hooks in the current packed product.
// The loopback provider records normalized events and never runs the helpers.
import assert from "node:assert/strict"
import { configs, pkg, project } from "../../hosts-project.ts"
import { operation } from "../../../../session/hosts.ts"
import { matches } from "../../../../session/engine.ts"
import { parseRule, validate } from "../../../../session/rules.ts"
import { localInput, scenarioQuestion } from "../../../../session/scenario.ts"
import { planSessionRequests } from "../../../../src/decision-model.ts"

// The published examples are contracts with the parser and the wire format.
// Never use a model call to verify the shape of a request.
const readme=await Bun.file("README.md").text()
const design=await Bun.file("docs/design-model.md").text()
const rules=[...readme.matchAll(/^```markdown\n([\s\S]*?)^```$/gm)]
const ids=["creating-pr","ready-pr","debugging","report-tests","history-seeds","deployment"]
assert.equal(rules.length,ids.length,"Keep the README session examples and their filenames together")
const examples=rules.map((block,i)=>parseRule(ids[i]!,block[1]!))
validate(examples)

// Exercise the shared child on the later tool result. Supply the two root
// scores independently so neither parent can hide a broken path in the other.
for (const [prompt,bug,pr] of [
  ["Fix the checkout bug and open a PR.",true,true],
  ["Fix the checkout bug.",true,false],
  ["Open a PR.",false,true],
  ["Run the tests.",false,false]
] as const) {
  let checks=0
  const result=await matches(examples,[
    {kind:"prompt",text:prompt},
    {kind:"request",tool:"Bash",text:"bun test",call:"tests"},
    {kind:"result",tool:"Bash",text:"bun test",call:"tests",success:true}
  ],async(_,questions)=>questions.map(q=>{
    if(q.label==="Match [debugging]")return Number(bug)
    if(q.label==="Match [creating-pr]")return Number(pr)
    if(q.label==="Match [deployment]"||q.label?.startsWith("Conflict ["))return 0
    if(q.label==="Match [ready-pr]"||q.label?.startsWith("Compatible ["))return 1
    assert.equal(q.label,"Match [report-tests]")
    checks++
    return 1
  }))
  assert.equal(result.get("report-tests"),bug||pr,prompt)
  assert.equal(checks,Number(bug||pr),prompt)
}
for (const [source,prompt,scenario] of [
  [readme,"Deploy to production.","The target is production."],
  [design,"Yes","The user agrees."]
] as const) {
  const input=localInput({kind:"prompt",text:prompt},"codex")
  const {requests}=planSessionRequests(input,[scenarioQuestion(scenario)],{format:"gemini",model:"gemini-decision-2"})
  assert.equal(requests.length,1)
  const example=source.match(/^```json\n([\s\S]*?)^```$/m)
  assert(example,"Missing documented Gemini request for "+prompt)
  assert.deepEqual(JSON.parse(example[1]!),JSON.parse(requests[0]!.body))
}
console.log("Verified README session rules and both documented Gemini requests")

const html=await Bun.file("site/index.html").text()
const prompt=html.match(/aria-label="Setup prompt text">([^<]+)<\/textarea>/)?.[1]
if(!prompt)throw Error("Missing setup prompt")
for(const host of ["codex","claude","antigravity"] as const) {
  const p=await project(host)
  try{
    await p.install()
    await p.install()
    const settings=await Bun.file(p.path(configs[host])).json()
    const ag=host==="antigravity"
    const name=ag?"PreInvocation":"UserPromptSubmit"
    const handler=settings[ag?"lint-anything":"hooks"][name][0]
    const input=ag?{hookEventName:name,conversationId:"entry",lastUserInput:prompt,invocationNum:0,initialNumSteps:1}
      :{hook_event_name:name,session_id:"entry",turn_id:"turn",prompt}
    await p.run(["sh","-c",(handler.hooks??[handler])[0].command],input)
    if(!p.prefixes.some(events=>events[0]?.text===prompt))throw Error(host+" dropped setup evidence")
    const names=new Set<string>()
    // Inspect the actual shipped instructions, without supplying any reference files.
    const files:string[]=(await Bun.file(p.path(pkg+"/package.json")).json()).files
    for(const file of files.filter(path=>path.startsWith(".lint-anything/session/"))){
      const source=await Bun.file(p.path(file)).text()
      if(source!==await Bun.file(p.path(pkg+"/"+file)).text())throw Error("Changed installed rule "+file)
      for(const [,command,helper] of source.matchAll(/(bun node_modules\/[^\s]+\/scripts\/([\w-]+)\.js)/g)){
        // The guide review helper emits no dedicated operation label.
        const label=helper==="guide"?"shell command":"lint-anything "+helper
        if(!await Bun.file(p.path(command!.slice(4))).exists()||
            operation("Bash",{command})!==label)throw Error("Unrecognized helper "+helper)
        names.add(helper!)
      }
    }
    if(["candidates","review","review-session","history","score","guide","replay","confirm"].some(id=>!names.has(id)))throw Error("Missing helper in starter graph")
    console.log(host,prompt.length,"characters received and",names.size,"installed helper paths recognized")
  }finally{await p.close()}
}
