---
match: "The session rule failed development replay, misses a trace prefix or needs optimization of scope, guards or verdict criteria."
parents: ["la-design"]
evidence: ["prompt"]
when: {"any":[{"all":[{"event":"prompt"},{"match":"The session rule failed development replay, misses a trace prefix or needs optimization of scope, guards or verdict criteria."}]},{"after":{"all":[{"event":"prompt"},{"match":"The session rule failed development replay, misses a trace prefix or needs optimization of scope, guards or verdict criteria."}]}}]}
enforce: {"event":"stop"}
criteria: {"true":"The agent changes expected labels to make a rule pass or activates an optimized draft before verification.","false":"The agent tunes a draft with fixed labels and reserves activation for successful review."}
---

Send JSON on stdin from the Git root to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js.
On prefix errors try {"action":"optimize","id":"<id>","matches":[],"criteria":[],"guards":[]}. Provide up to three match strings, three {"true":"breach","false":"pass"} pairs and three enforce guards. Empty arrays keep originals. Omit guards to keep or include null to try removal. Check precision, recall, ancestor pruning, guard timing and evidence. Keep labels, instruction and intent fixed. With stable scope between prompts and both final verdicts the helper may retry matching without replies. Exact combinations replay across the graph. Ties favor originals. Only the draft changes. Replay before requesting fresh review.
