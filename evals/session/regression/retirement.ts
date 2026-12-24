// Check the same built entry point that consumers import.
const api = await import(import.meta.dir+"/../../../dist/lib.js")
for (const key of ["DecisionModel","DecisionModelError","clef"])
  if (api[key] === undefined) throw Error("Missing public export "+key)
for (const key of ["Clef","ClefError"])
  if (key in api) throw Error("Retired alias shipped again "+key)

const declarations = await Bun.file(import.meta.dir+"/../../../dist/types/lib.d.ts").text()
if (/\bas Clef(?:Error)?\b/.test(declarations)) throw Error("Retired declaration still advertised")

// Retired guidance must stay available through the actual deployed graph.
const {original} = await import("../conversion/sources.ts")
const {cases,fileFor} = await import("../conversion/commands/practices.ts")
const {loadRules} = await import("../../../session/rules.ts")
for (const path of ["AGENTS.md","skills/lint-anything/SKILL.md"]) if (await Bun.file(path).exists())
  throw Error("Retired instructions restored "+path)
const graph=await loadRules()
for (const [name,line] of cases) {
  const file=fileFor(line)
  const old=(await original(file)).split("\n")[line-1]!
  const id="guide-"+name
  if (!old) throw Error("Missing historical instruction "+id)
  const rule=graph.find(r=>r.id===id)
  // Both an inherited case and a root with a local condition can emit
  // guidance. No unconditional or default root may replace a command.
  const rootMatch = rule?.context?.on==="prompt" && rule.match.trim() && rule.match!=="_"
  const examples = await Bun.file(".lint-anything/examples/session/"+id+".json").json()
  const expected = new Set(examples.flatMap((e:{expect:string[]})=>e.expect))
  if (!rule?.body || !rule.criteria || (!rule.parents?.length && !rootMatch) ||
      !["pass","violation","inapplicable"].every(outcome=>expected.has(outcome)))
    throw Error("Missing verified replacement "+id)
}
console.log("Verified public exports and",cases.length,"retired instructions")

// Account for every nonempty original line, including the examples and
// frontmatter. This checks provenance and packaging, not semantic quality.
const {files} = await import("../../../package.json")
const shipped=new Set(files)
const revision="d3040d602756d08b9a067753de4f1f502427572e"
for(const path of ["AGENTS.md","skills/lint-anything/SKILL.md"]){
  const lines=(await Bun.$`git show ${revision+":"+path}`.quiet()).text().split("\n")
  const covered=new Set<number>()
  for(const r of graph) {
    const name=".lint-anything/session/"+r.id+".md"
    const citation=(await Bun.file(name).text()).split("\n").find(s=>s.startsWith("# Source d3040d6 "+path+" "))
    if(!citation) continue
    if (shipped.has(name)!==path.includes("SKILL")) throw Error("Unexpected audience for "+name)
    if (r.criteria) {
      const examples=".lint-anything/examples/session/"+r.id+".json"
      if (!r.body || !await Bun.file(examples).exists() || shipped.has(examples)!==shipped.has(name))
        throw Error("Missing guidance or examples for "+name)
    }
    for (const span of citation.split(" ").at(-1)!.split(",")){
      const [start,end=start]=span.split("-").map(Number)
      if(!start || !end || start>end || end>lines.length) throw Error("Invalid source "+citation)
      for(let i=start;i<=end;i++) covered.add(i)
    }
  }
  for(const [i,line] of lines.entries()) if(line.trim() && !covered.has(i+1))
    throw Error("Unmapped source "+path+" line "+(i+1))
  console.log(path,lines.filter(s=>s.trim()).length,"nonempty source lines mapped")
}

// Reject a reintroduced manual or skill dependency in the package or graph.
if(files.some(name=>/^(?:skills|references|docs)(?:\/|$)|(?:^|\/)(?:SKILL|AGENTS)\.md$/.test(name))) throw Error("Shipped static guidance")
for (const rule of graph) if (shipped.has(".lint-anything/session/"+rule.id+".md") &&
    /(?:skills\/lint-anything|references\/[^ ]+\.md)/.test(rule.body))
  throw Error("Starter rule still depends on a separate manual: "+rule.id)

// User-owned references can still be converted. Exercise a disposable
// historical document without reintroducing it to the product or checkout.
// Script the model's support verdict to isolate scope and activation behavior.
const {convert} = await import("../../../session/conversion.ts")
const {answered} = await import("../../../session/detector.ts")
const {book} = await import("../../../session/instructions.ts")
const {mkdtemp,rm} = await import("node:fs/promises")
const {tmpdir}=await import("node:os")
const {join}=await import("node:path")
const cwd=process.cwd()
const fixture=await mkdtemp(join(tmpdir(),"manual-"))
const manual="references/running.md"
try {
  const reference=await original("skills/lint-anything/references/running.md")
  await Bun.write(join(fixture,manual),reference)
  process.chdir(fixture)
  const discovered = await convert({consent:true,action:"discover",files:[manual]},
    async (_,questions)=>questions.map(()=>1))
  if (!("items" in discovered) || !discovered.items) throw Error("Missing manual")
  const passage=discovered.items.find(item=>item.text.includes("**No arguments.**"))
  if(passage?.domain!=="Reference "+manual)throw Error("Unscoped reference")
  const checks=[book.questions.get("explicit")!,book.questions.get("extra")!]
  const practices=[
    {source:passage.source,id:"reference-example",body:"Run lint-anything without file arguments."}
  ]
  const draft=await convert({consent:true,action:"draft",practices},answered(checks,[1,0]))
  if(!("rules" in draft) || !draft.rules || draft.active || !draft.rules.some(r=>r.markdown.includes(passage.domain)) ||
     !draft.rules.some(r=>r.id==="reference-example")) throw Error("Missing scoped draft")
  const rejected=await convert({consent:true,action:"draft",practices},answered(checks,[1,1]))
  if(!("candidates" in rejected) || rejected.candidates?.[0]?.result!=="review" || rejected.rules?.length!==0)
    throw Error("Draft adds an unsupported obligation")
} finally {
  process.chdir(cwd)
  await rm(fixture,{recursive:true,force:true})
}
