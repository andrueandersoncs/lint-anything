// Offline verification of the desktop study. No access to a chat, rule
// body, provider, private session cache or generated receipt is required.
import study from "./desktop-late.json"

const clients: Record<string, [number, string]> = {
  codex: [6,"apply_patch"], claude: [8,"Write"], antigravity: [5,"write_file"]
}
if (!/^[a-f0-9]{64}$/.test(study.sha256)) throw Error("Missing archive identity")
const seen = new Set<string>()
for (const row of study.results) {
  const {host, batch, disclosures} = row
  const spec = clients[host]
  if (!spec || seen.has(host)) throw Error("Invalid host")
  seen.add(host)
  const trace = row.traces[0]
  const sequence = trace?.sequence ?? []
  const initial = batch.filter(q=>q.stage==="prompt").flatMap(q=>q.labels).sort()
  const refreshed = batch.filter(q=>q.stage==="result").flatMap(q=>q.labels).sort()
  const activation = batch.find(q=>q.labels.includes("report+"))
  const checks = {
    installed: row.handlers === spec[0],
    prompt: row.traces.length === 1 && trace?.trimmedPrompt,
    initial: row.receipt && Bun.deepEquals(initial,["editing+","initial+","report-","task+"]),
    linkedEdit: trace?.linked && sequence.length === 4 && sequence[0]?.[0] === "prompt" &&
      sequence[1]?.[0] === "request" && sequence[1][1] === spec[1] && sequence[2]?.[0] === "result" &&
      sequence[2][1] === spec[1] && sequence[2][2] === true && sequence[3]?.[0] === "stop" && sequence.every(e=>!e[3]),
    postEdit: Bun.deepEquals(refreshed,["editing+","report+"]) &&
      activation && trace && row.edited < activation.at && activation.at < trace.lastHook &&
      batch.every((q,i)=>q.at >= (batch[i-1]?.at ?? 0) && trace && q.at<=trace.lastHook &&
        (q.stage==="prompt" ? !q.saved && q.at<=row.edited :
          q.stage==="result" && q.saved && q.at>=row.edited)),
    bothRecorded: Bun.deepEquals(disclosures,[{rule:"initial",sent:1},{rule:"report",sent:1}]),
    visible: row.visibleMatch,
    finalText: trace?.report
  }
  console.log(host,row.version,checks)
  if (activation && trace) console.log({
    editToPositiveMatchMs: activation.at - row.edited,
    positiveMatchToStopMs: trace.lastHook - activation.at
  })
  if (!Object.values(checks).every(x=>x===true)) process.exitCode = 1
}
for (const host in clients) if (!seen.has(host)) throw Error("Missing desktop observation for " + host)
