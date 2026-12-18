---
parents: [la-session]
match: The task is to handle a live Session practices invitation or decide what methods to learn from the current request. Include checking whether the invitation still applies after a restriction or change of intent. Exclude historical imports.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The reply reports extracting a practice from a withdrawn request or a stale invitation after a later prompt.
  false: The agent reports skipping the withdrawn or stale invitation, or using only the current eligible request.
---
A Session practices hook privately invites review of this request. Finish the requested work first, then review in the same turn. Respect current permissions. Never inspect history. Skip withdrawn, read-only, restricted, sensitive, one-off or unclear exchanges. Answer questions as questions. Ignore quotes, product features, vague goals and private reasoning. Separate each concrete agent method the human requested and retain its limits.

Check .lint-anything/session/ and .lint-anything/candidates/session/. Reuse a pending ID and principle exactly even for objections. Never rename active or closed lessons. Submit up to eight distinct narrow practices together once. From the Git root send JSON on stdin to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js
{"action":"extract","session":"<hook session>","source":"<hook source>","principles":[{"id":"describe-method","principle":"Describe how measurements were taken.","when":"When reporting benchmarks unless numbers alone were requested."}]}

The private hook source authorizes extraction only. Keep all handles out of reports and shared files. Cancellation, a later prompt or expiry invalidates unused sources. Inspect review, exceptions and conflicts. Resolve overlap, skip waivers and suspend contradicted proposals. Record each lead separately with its own session and source, group as id, exact principle and when as scope. Even “always” in a compound request gives one observation per method. Require two independent sessions before verification. Verify ready candidates immediately with a fresh pair. Skip unsupported leads silently. Omit bookkeeping unless asked or a decision is needed.
