import { changeTrace, InvalidTraceAction, readTraces, traceIndex } from "./trace-store.ts"
import { lifecycle } from "./trace-lifecycle.ts"

// In an installed package the replay module includes the engine and its
// dependencies. The rest of the viewer stays a self-contained Bun app.
async function engine(): Promise<typeof import("./trace-replay.ts")> {
  const file = await Bun.file(import.meta.dir + "/../src/decision-model.ts").exists()
    ? "/trace-replay.ts" : "/../dist/trace-replay.js"
  return import(import.meta.dir + file)
}
const json = (data: unknown, status = 200) => Response.json(data, {status, headers: {"Cache-Control":"no-store"}})
const error = (message: string, status = 400) => json({error:message}, status)
let scoring = false

export async function traces(req: Request) {
  try {
    let index
    if (req.method === "GET") {
      const session = new URL(req.url).searchParams.get("session")
      if (session !== null) {
        const events = readTraces(session)
        for (const e of events) e.steps = e.steps.filter(s => s.kind !== "assessment")
        return json({events})
      }
      index = traceIndex()
    } else {
      if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
        return error("Expected JSON.", 415)
      const input = await req.json().catch(() => null) as Record<string, unknown> | null
      if (!input || typeof input !== "object" || Array.isArray(input)) return error("Invalid request.")
      if (input.action === "replay") {
        if (typeof input.session !== "string") return error("Select a session.")
        if (scoring) return error("A session comparison is in progress.", 409)
        scoring = true
        try {
          const replay = await engine()
          const records = readTraces(input.session).filter(r => r.host !== "helper")
          // A browser may have been open across further turns or eviction.
          // Only score the exact event sequence the user reviewed.
          if (!records.length || !Bun.deepEquals(input.eventIds, records.map(r => r.id)))
            return error("Session changed. Refresh and review the selected events before replay.",409)
          try { return json(await replay.replayTrace(records, input, req.signal)) }
          catch (e) {
            if (e instanceof replay.ReplayError) return error(e.message)
            throw e
          }
        } finally { scoring = false }
      }
      index = changeTrace(input)
      if (!index) return error("No trace journal available.")
    }
    const models = await engine().then(m => m.replayModels()).catch(() => ({ unavailable: "Build the replay engine." }))
    return json({ ...index, lifecycle: await lifecycle(), models })
  } catch (e) {
    if (e instanceof InvalidTraceAction) return error(e.message)
    return error("Trace data unavailable. Check the local cache and installed package.", 500)
  }
}
