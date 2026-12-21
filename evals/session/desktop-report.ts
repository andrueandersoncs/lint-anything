// Offline summary of the redacted per-session desktop audits.
import rows from "./desktop.json"
const hosts = new Map([
  ["codex", { count: 6, edit: "apply_patch", shell: "Bash" }],
  ["claude", { count: 8, edit: "Write", shell: "Bash" }],
  ["antigravity", { count: 5, edit: "write_file", shell: "run_command" }]
])
for (const r of rows) {
  const host = hosts.get(r.host)
  if (!host) throw Error("Unknown desktop")
  // Old audits predate rule installation and recorded the package link.
  const installed = r.handlers === host.count && ("rulesInstalled" in r ? r.rulesInstalled && !r.linked : r.linked)
  const steps = r.trace?.sequence ?? []
  const paired = steps.length===8 && steps[0]?.[0]==="prompt" &&
    [1,3,5].every(i=>steps[i]?.[0]==="request" && steps[i+1]?.[0]==="result" &&
      steps[i]?.[1]===(i===1 ? host.edit : host.shell) && steps[i]?.[1]===steps[i+1]?.[1] &&
      steps[i]?.[2]===(i+1)/2 && steps[i]?.[2]===steps[i+1]?.[2] && steps[i+1]?.[3]===(i!==5)) &&
    steps.at(-1)?.[0]==="stop"
  const complete=installed && paired && r.receiptMatches && steps.at(-1)?.[4]==="verified"
  // The operator saw the existing sample pass before submitting each fresh
  // receipt probe. Codex stores the human thread creation time to the second.
  const sampleUpperBound = r.receiptMatches ?
    r.trialSubmitted - r.setupSubmitted + (r.host==="codex" ? 1000 : 0) : null
  console.log(r.host,r.stage,{installed,setup:r.configAt-r.setupSubmitted,
    sampleUpperBound,
    receipt:r.receiptMatches && r.fileAt!==null?r.fileAt-r.trialSubmitted:null,
    stop:r.trace?r.trace.lastHook-r.trialSubmitted:null,paired,complete})
}
