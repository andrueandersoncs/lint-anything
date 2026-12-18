---
match: "A session rule is ready for testing, or the user asks how to verify or repair a draft that judges agent conduct. Wait for any prerequisite read to succeed."
parents: ["la-design","la-session-ready"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The reply reports activating a rule on development replay or optimization alone.","false":"The reply reports activation only after review passed the fresh pair, or leaves a failed or unverified change inactive."}
---

In .lint-anything/drafts/session/<id>/ prepare rule.md, labeled examples.json and fresh final.json. From the Git root send JSON on stdin to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js
{"action":"replay","id":"<id>"}
Replay adds saved and supporting traces. Practices get greeting, routine edit, later greeting and cancellation checks. Add near misses, partial waivers, task changes and resumption.

After success send {"action":"review","id":"<id>"}. New rules require eligible feedback and scope verification. Reserve an unseen mistake/pass pair. Exclude scored cases and prefixes across rules, even retired ones or renamed calls. Preserve tried.json. On failure keep the active version and repair before a fresh pair. Success writes rules, traces and reviews under .lint-anything in session/, examples/session/ and history/session/. Report outcomes, synthetic evidence and gaps for requested reviews. Only hooks evaluate session rules. For prefix errors, optimize the draft and retry on development traces. Never activate on development success alone.
