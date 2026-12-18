---
match: "Designing test conversations to exercise a rule about the agent's own behavior. Examples of application code and labels on file contents are unrelated."
parents: ["la-design"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent supplies a trace that treats a tool proposal alone as proof of completed execution.","false":"The trace distinguishes a proposal from a confirmed result and leaves missing outcome evidence undecided."}
---

In .lint-anything/drafts/session/<id>/ use JSON arrays in examples.json for development and final.json for a fresh mistake/pass pair.
[{"events":[{"kind":"prompt","text":"Review a PR."}],"expect":["inapplicable"],"boundary":"near-miss"}]

Start with prompt. Use up to 24 synthetic events per trace and 500 characters per field. Label each prefix in expect before tuning. Use inapplicable outside scope, inconclusive for pending or ambiguous matches, pass or violation when observable. Include development boundaries exception (allowed) and near-miss (unrelated).

Link request and result by tool and unique call ID. Set success only for known results. Mark gaps incomplete, including stop with open calls. Use stop for visible replies. Test both edit/test orders, missing results and truthful failure reports. Follow a rejected stop with another stop before another prompt.

For a blocked PR set denied true on the request and omit its result. Retry with a new call. Use gh pr create --draft target 0123456789abcdef then gh pr create target 0123456789abcdef with the same target on the successful result. A proposal alone cannot prove execution.

Use e.g. "signals":["practice-ready"] on linked helper successes. Use the same reduced operation on request and result. Omit raw output and source handles. Test failed and unrelated events.
