import { hash } from "../../session/rules.ts"
import { local } from "./hosts-live.ts"
import { cohorts } from "./receipt-flat-cases.ts"
import { judge, model, replay, type Scores } from "./receipt-flat-judge.ts"
import { candidate } from "./receipt-flat-rules.ts"

const hosts = ["codex","claude","antigravity"] as const
const digest = new Bun.CryptoHasher("sha256").update(JSON.stringify(candidate)).digest("hex")
if (digest!=="747fa3a6dc76ec5292bcfe086134fac8d673326e12cce490a9b21328febd1f81") throw Error("Changed rule set")
const fingerprint = hash(JSON.stringify([cohorts,digest,hosts]))
const bodies = new Map(candidate.map(r=>[r.body,r.id]))
const path = import.meta.dir + "/receipt-flat.json"
type Row = {host:string;prompt:string;batches:string[];received:string[];version?:string;installMs?:number;turnMs?:number;failure?:string}
type Trial = {model:string;fingerprint:string;digest:string;decisions:Scores;rows:Row[]}

async function live() {
  if (await Bun.file(path).exists()) throw Error("Preserve existing receipts")
  const trial:Trial = {model,fingerprint,digest,decisions:{},rows:[]}
  const ask = await judge(trial.decisions,candidate,75000)
  let queue = Promise.resolve()
  for (const cases of Object.values(cohorts)) {
    let next = 0
    async function worker() {
      while (next<cases.length) {
        const {prompt} = cases[next++]!
        for (const host of hosts) {
          const row:Row = {host,prompt,batches:[],received:[]}
          try {
            const result = await local(host,{prompt,expected:[...bodies.keys()],
              dynamic:{rules:candidate,ask:ask([prompt],row.batches)}})
            Object.assign(row,result,{received:result.received.map(body=>bodies.get(body)!)})
            if (!row.batches.length || row.batches.some(key=>!trial.decisions[key] || trial.decisions[key]?.failure))
              row.failure = "decision"
          } catch { row.failure = "client" }
          trial.rows.push(row)
          queue = queue.then(async()=>{await Bun.write(path,JSON.stringify(trial,null,2)+"\n")})
          await queue
          console.log(host,trial.rows.length,row.received.join(","),row.failure??"")
        }
      }
    }
    await Promise.all([worker(),worker(),worker()])
  }
  return trial
}
const trial:Trial = Bun.argv[2]==="live" ? await live() : await Bun.file(path).json()
if (trial.model!==model || trial.fingerprint!==fingerprint || trial.digest!==digest || trial.rows.length!==99)
  throw Error("Incomplete or changed trial")
for (const [name,cases] of Object.entries(cohorts)) for (const host of hosts) {
  let exact=0, required=0, present=0, optional=0, extra=0, duplicate=0, silent=0
  for (const c of cases) {
    const rows = trial.rows.filter(r=>r.prompt===c.prompt && r.host===host)
    if (rows.length!==1) throw Error("Missing or duplicated client run")
    const {failure,received,batches} = rows[0]!
    if (!failure) {
      const predicted = await replay(trial.decisions,candidate,[c.prompt],batches)
      if (!Bun.deepEquals(predicted,received)) console.log("Delivery discrepancy",host,c.prompt,predicted,received)
    }
    const unique = new Set(received)
    const hits = c.expected.filter(id=>unique.has(id)).length
    const permitted = c.optional?.filter(id=>unique.has(id)).length ?? 0
    if (!failure && hits===c.expected.length && received.length===hits+permitted) exact++
    else console.log("Mismatch",host,c.prompt,received,failure??"")
    if (!failure && !received.length && !c.expected.length && !c.optional) silent++
    required+=c.expected.length
    present+=hits
    optional+=permitted
    extra+=unique.size-hits-permitted
    duplicate+=received.length-unique.size
  }
  console.log(name,host,JSON.stringify({exact,required,present,optional,extra,duplicate,silent}))
}
const batches = Object.values(trial.decisions)
console.log("batches",batches.length,"inputs",batches.reduce((n,b)=>n+b.inputs,0))
