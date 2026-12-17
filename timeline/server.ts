// Start from the project root. Viewing history never runs selectors or asks a model.
import { basename } from "node:path"
import page from "./index.html"
import { readImpact } from "./activity.ts"
import { readLessons, readReview, readSupport } from "./lessons.ts"
import { readFeedback } from "./feedback.ts"
import { readSamples } from "./samples.ts"
import { readSessions } from "./sessions.ts"

// A loopback listener can also receive requests from other local users.
// The launch link unlocks this project's data for this server's lifetime.
const viewer = "la-view-" + crypto.randomUUID()
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  development: false,
  routes: {
    "/": page,
    "/timeline": {
      async GET(request) {
        // Require a same-origin fetch, including on browsers without Fetch Metadata.
        const headers = request.headers
        if (headers.get("x-lint-anything-view") !== viewer ||
            headers.get("host") !== server.url.host || headers.get("x-lint-anything") !== "timeline" ||
            (headers.has("origin") && headers.get("origin") !== server.url.origin) ||
            (headers.has("sec-fetch-site") && headers.get("sec-fetch-site") !== "same-origin")) {
          return new Response(null, { status: 403 })
        }
        try {
          const rule = new URL(request.url).searchParams.get("rule")
          const options = { headers: { "Cache-Control": "no-store" } }
          if (rule !== null) {
            const record = await readReview(rule)
            const samples = readSamples(rule)
            if (!record) return Response.json(samples.length ? { samples } : null, options)
            const linked = readFeedback(rule, record.at)
            if (record.candidate) {
              const known = new Set(linked.feedback.map(item => item.session))
              for (const item of await readSupport(rule, record.candidate)) {
                if (!known.has(item.session)) linked.feedback.push({ ...item, agent: "Agent", quote: null })
              }
              linked.feedback.sort((a, b) => a.at.localeCompare(b.at))
            }
            return Response.json({ ...record, ...linked, samples }, options)
          }
          const project = basename(process.cwd())
          const lessons = await readLessons()
          const today = new Date().toISOString().slice(0, 10)
          return Response.json({ project, lessons, today, ...readImpact(), sessions: readSessions() }, options)
        } catch {
          return new Response("Could not read local history.", { status: 500 })
        }
      }
    }
  },
  fetch: () => new Response(null, { status: 404 })
})

console.log(`Open ${server.url}#view=${viewer} to view the project impact dashboard. Press Ctrl+C to stop.`)
