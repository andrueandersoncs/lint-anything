---
match: "Handling a Session practices invitation, including the user asking how to extract methods or react to a withdrawn request. A practice-invited signal indicates an invitation. Exclude file policies and past sessions."
parents: ["la-collect","la-invitation"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The reply reports extracting a practice from a withdrawn request or a stale invitation after a later prompt.","false":"The agent reports skipping the withdrawn or stale invitation, or using only the current eligible request."}
---

A Session practices hook invites a private review in this turn after the requested work. Respect current permissions. Never inspect history. Skip withdrawn, read-only, restricted, sensitive, one-off or unclear exchanges. Answer questions as questions. Separate each concrete method requested of the agent and retain its limits. Exclude product behavior, quotes, vague goals and private reasoning.

Check .lint-anything/session/ and .lint-anything/candidates/session/. Reuse pending IDs and principles exactly. Never rename active or closed lessons. Submit up to eight distinct practices together once. From the Git root send JSON on stdin to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js
{"action":"extract","session":"<hook session>","source":"<hook source>","principles":[{"id":"method","principle":"Explain the measurement method.","when":"When reporting benchmarks unless asked for numbers alone."}]}

The hook source is for extraction only. Keep handles private. Cancellation, a later prompt or expiry invalidates unused sources. Check review, exceptions and conflicts. Skip waivers and suspend contradicted proposals. Record each lead with its own session and source, group as id, exact principle and when as scope. Even “always” in a compound request gives one observation per method. Require two independent sessions before verification. Verify ready candidates immediately with a fresh pair. Omit bookkeeping unless asked or a decision is needed.
