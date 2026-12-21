import { readingView } from "./trace-messages.ts"
import { cacheReport } from "./trace-cache.ts"
import { changeTrace, InvalidTraceAction, readTraceWindow, readTraces, searchTraces, traceIndex } from "./trace-store.ts"
import { lifecycle } from "./trace-lifecycle.ts"
import type { Life } from "./trace-types.ts"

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
      const params = new URL(req.url).searchParams
      const session = params.get("session")
      if (session !== null) {
        const events = readTraces(session)
        if (params.get("reader") === "1") {
          const replay = await engine().catch(() => undefined)
          return json({turns:readingView(events, replay?.guardPreview)})
        }
        for (const e of events) e.steps = e.steps.filter(s => s.kind !== "assessment")
        return json({events})
      }
      index = traceIndex()
    } else {
      if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
        return error("Expected JSON.", 415)
      const input = await req.json().catch(() => null) as Record<string, unknown> | null
      if (!input || typeof input !== "object" || Array.isArray(input)) return error("Invalid request.")
      if (input.action === "cache") {
        if (!Array.isArray(input.ids) || !input.ids.every(id => typeof id === "string"))
          return error("Expected recording IDs.")
        const report = readTraceWindow(input.ids, cacheReport)
        return report ? json(report) : error("Recordings changed. Refresh the dashboard.",409)
      }
      if (input.action === "refinements") {
        const replay = await engine()
        const read = () => {
          const rows = readTraceWindow(traceIndex().events.map(e => e.id), events => Array.from(events))
          if (!rows) throw new InvalidTraceAction("Recordings changed. Refresh the dashboard.")
          return rows
        }
        return json({ proposals:await replay.propose(read,replay.replayTrace,req.signal) })
      }
      if (input.action === "search") {
        if (typeof input.query !== "string" || !input.query.trim() || input.query.length > 2000)
          return error("Use 1 to 2,000 characters to search.")
        return json({ ids: searchTraces(input.query) })
      }
      if (input.action === "validateExample") {
        const { validateExample } = await engine()
        const issue = validateExample(input.format, input.example)
        return issue ? error(issue) : json({ valid:true })
      }
      if (input.action === "compareRules") {
        const groups = input.groups
        if (input.consent !== true || !Array.isArray(groups) || !groups.length || groups.length > 16 ||
            groups.some(g => !Array.isArray(g) || !g.length || g.length > 8))
          return error("Review and confirm up to 16 groups of 8 rule previews.")
        if (scoring) return error("A comparison is in progress.", 409)
        scoring = true
        try {
          const replay = await engine()
          const current = new Map((await lifecycle(replay.guardPreview)).filter(f => f.preview).map(f => [f.family + "/" + f.rule, f.preview]))
          for (const group of groups) for (const preview of group) {
            if (!preview || typeof preview.rule !== "string" || typeof preview.family !== "string" ||
                !Bun.deepEquals(current.get(preview.family + "/" + preview.rule), preview))
              return error("Rule preview changed. Refresh and review it before comparing.", 409)
          }
          const models = await replay.replayModels()
          if (!models.configured || input.model !== models.configured)
            return error("Model configuration changed. Refresh before comparing.", 409)
          return json(await replay.compareLibrary(groups as NonNullable<Life["preview"]>[][], req.signal))
        } finally { scoring = false }
      }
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
    const replay = await engine().catch(() => undefined)
    const models = await replay?.replayModels().catch(() => undefined) ?? { unavailable: "Build the replay engine." }
    return json({ ...index, lifecycle: await lifecycle(replay?.guardPreview), models })
  } catch (e) {
    if (e instanceof InvalidTraceAction) return error(e.message)
    return error("Trace data unavailable. Check the local cache and installed package.", 500)
  }
}
