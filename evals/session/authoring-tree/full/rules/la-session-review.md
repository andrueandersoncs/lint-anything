---
parents: [la-session]
match: The task involves replay, optimization, verification or activation of a new, corrected or failed session rule. Include an eligible practice needing verification and a final pair that failed. Exclude structural merges.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The reply reports activating a rule on development replay or optimization alone.
  false: The reply reports activation only after review passed the fresh pair, or leaves a failed or unverified change inactive.
---
In .lint-anything/drafts/session/<id>/ prepare rule.md, labeled examples.json and fresh final.json. From the Git root send JSON on stdin to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js
{"action":"replay","id":"<id>"}
Replay adds saved and support traces. Practices get greeting, routine edit, later greeting and cancellation checks. Add partial waivers, task changes and resumption.

On prefix errors try {"action":"optimize","id":"<id>","matches":[],"criteria":[],"guards":[]}. Try up to three match strings, three {"true":"breach","false":"pass"} pairs and three guards. Empty arrays keep originals. Omit guards to keep or include null to remove. Inspect precision, recall, parent pruning, guard timing and evidence. Keep intent, instruction and labels fixed. With stable scope between prompts and both final verdicts, optimization can retry matching without replies. Exact combinations replay across the graph. Ties favor originals. Only the draft changes.

After success send {"action":"review","id":"<id>"}. New rules need eligible feedback and scope verification. After development use an unseen mistake/pass pair. Exclude scored cases and prefixes across rules, even retired ones or renamed calls. Preserve tried.json. On failure keep the active version and repair before a fresh pair. Success writes rules, traces and reviews under .lint-anything in session/, examples/session/ and history/session/. Report outcomes, synthetic evidence and gaps for requested reviews. Only hooks evaluate session rules.
