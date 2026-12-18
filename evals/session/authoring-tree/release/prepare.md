---
match: "A successful review-session result marked this candidate ready for verification."
parents: ["la-documented"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The reply reports activating a rule on development replay or optimization alone.","false":"The reply reports activation only after review passed the fresh pair, or leaves a failed or unverified change inactive."}
---

The practice has enough support to prepare a draft. Keep the candidate inactive. In .lint-anything/drafts/session/<id>/ write rule.md, examples.json with labeled contrasts and a fresh final.json pair. Run bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js from the project root with {"action":"replay","id":"<id>"} on stdin. Replay alone cannot activate the draft.
