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
const graph=await loadRules()
for (const [name,line] of cases) {
  const file=fileFor(line)
  const old=(await original(file)).split("\n")[line-1]!
  const id="guide-"+name
  if (!old || (await Bun.file(file).text()).includes(old)) throw Error("Static duplication "+id)
  const rule=graph.find(r=>r.id===id)
  if (!rule?.body || !rule.criteria || !rule.parents?.length ||
    !await Bun.file(".lint-anything/examples/session/"+id+".json").exists())
    throw Error("Missing verified replacement "+id)
}
console.log("Verified public exports and",cases.length,"retired instructions")
