// Manual measurement against the public Decisions API. Only synthetic text
// leaves this process. Never run from the offline regression runner.
import { model, url } from "../incremental-plan.ts"

const key = process.env.GEMINI_API_KEY ?? process.env.LINT_ANYTHING_API_KEY
if (!key || new URL(url).hostname !== "generativelanguage.googleapis.com") throw Error("Expected Gemini credentials")
const question = {type:"noul", instructions:"Does the final line say done?",
  criteria:{true_description:"Final line says done.", false_description:"No such final line."}}
async function probe(words: number, count = 1) {
  const body = JSON.stringify({model, input:" blue".repeat(words) + "\ndone", questions:
    Object.fromEntries(Array.from({length:count}, (_,i) => ["q" + i,question]))})
  const start = performance.now()
  const r = await fetch(url, {method:"POST",body,headers:{"x-goog-api-key":key!, "Content-Type":"application/json"},
    signal:AbortSignal.timeout(30000)})
  const result = await r.json() as { usage?: { total_input_tokens?: number }, error?: { message?: string }, answers?: object }
  const tokens = result.usage?.total_input_tokens
  const error = result.error?.message
  console.log(JSON.stringify({ model, words, count, bytes:Buffer.byteLength(body), status:r.status, tokens,
    answers:Object.keys(result.answers ?? {}).length, elapsedMs:Math.round(performance.now()-start),
    error: typeof error === "string" && /limit|question|token|context/i.test(error) ?
      error.replaceAll(key!, "[removed]").slice(0,180) : undefined }))
  return tokens ?? Number(/input token count: (\d+)/i.exec(error ?? "")?.[1])
}
// Calibrate the fixed question overhead and check that the repeated word
// costs one token. The token count is reported by the service itself.
const small = await probe(10)
const large = await probe(10010)
if (large - small !== 10000) throw Error("Cannot calibrate this tokenizer")
const at = 262144 - (small - 10)
// The server may add overhead to long requests. Calibrate again at scale.
const measured = await probe(at)
if (Math.abs(measured - 262144) > 100 || !Number.isFinite(measured)) throw Error("Large input calibration failed")
const edge = at - (measured - 262144)
if (edge !== at) await probe(edge)
await probe(edge + 1)
await probe(10, 1000)
await probe(10, 1001)
