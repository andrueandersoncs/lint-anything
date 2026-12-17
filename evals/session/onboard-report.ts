// Reproduce the onboarding counts and table using only published observations.
type Row = {
  host:string
  upgrade:boolean
  installation:{ms:number; status:number}
  verifiedSample: number|null
  firstGuidance: number|null
  used:number
  installed:boolean
  assisted:boolean
  stable:boolean
  repaired:boolean
  removed:boolean
  preserved:boolean
  probe:{ms:number;status:number;verified:boolean}
  receipt:boolean
  ordered:boolean
  links:boolean
  events:(string|boolean)[][]
}
const source = await Bun.file(import.meta.dir+"/onboard.jsonl").text()
const rows = source.trim().split("\n").map(line => JSON.parse(line) as Row)
const install = (r:Row) => r.installed && !r.assisted && r.installation.status === 0
const receipt = (r:Row) => r.receipt && r.probe.verified && r.probe.status === 0
const cycle = (r:Row) => r.stable && r.repaired && r.removed && r.preserved
const complete = (r:Row) => install(r) && receipt(r) && cycle(r) && r.ordered && r.links
const n = (pred:(r:Row)=>boolean) => rows.filter(pred).length
console.log({attempts:rows.length,installed:n(install),receipt:n(receipt),ordered:n(r=>r.ordered && r.links),
  lifecycle:n(cycle),complete:n(complete),sampleTimed:n(r=>complete(r)&&!!r.verifiedSample)})
console.log("| Attempt | CLI | Start | Setup | Sample | Match | Probe | Total | Agent install | Receipt and trace |")
console.log("| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |")
for (const [i,r] of rows.entries()) {
  const result = !receipt(r) ? "Failed" : !r.links || !r.ordered ? "Partial" :
    r.events.at(-1)?.[1] === true ? "Passed, Stop incomplete" : "Passed"
  console.log("| "+[i+1,r.host,r.upgrade?"Upgrade":"Clean",r.installation.ms,r.verifiedSample??"—",r.firstGuidance??"—",
    r.probe.ms,r.used,install(r)?"Yes":"No",result].join(" | ")+" |")
}
