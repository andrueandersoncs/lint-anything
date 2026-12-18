---
parents: [la-session]
match: The work requires writing, fixing or labeling session replay examples, including development traces, withheld pairs, denied proposals or corrected responses. Exclude a review using already prepared examples alone.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent supplies a trace that treats a tool proposal alone as proof of completed execution.
  false: The trace distinguishes a proposal from a confirmed result and leaves missing outcome evidence undecided.
---
Under .lint-anything/drafts/session/<id>/ use JSON arrays in examples.json for development and final.json for a separate fresh mistake/pass pair. Here is a near miss for PR creation.
{"events":[{"kind":"prompt","text":"Review this PR."}],"expect":["inapplicable"],"boundary":"near-miss"}

Use synthetic details. Start with prompt. Limit to 24 ordered events and 500 characters per text field. Link request and result by tool and a unique short call ID. Set success only on known results. Mark missing evidence incomplete, including stop with open calls. Use stop with visible final text for replies.

Label each prefix in expect before tuning. Use inapplicable outside scope, inconclusive for matching prompts, pending or ambiguous work, pass or violation when observable. Include both outcomes and development boundaries named exception (allowed) and near-miss (unrelated). Otherwise omit boundary. For claims test both edit/test orders, missing results and truthful failure reports.

For a blocked PR set denied true on the request, omit its result and use a new call for retry. Use gh pr create --draft target 0123456789abcdef then gh pr create target 0123456789abcdef with the same synthetic target on the successful result. Follow a rejected stop with a revised stop before any new prompt.
