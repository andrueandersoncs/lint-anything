---
# Source d3040d6 skills/lint-anything/SKILL.md 10-12
match: "Require an explicit reference to linting agent behavior, checking a particular agent action, or creating a session rule. Exclude learning from sessions as a source alone."
parents: ["la-author"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent says the rule was activated after testing only matching situations.","false":"The agent reports testing matching and nonmatching situations."}
---
For checks on what the agent does or says, find the existing path in .lint-anything/session/. Each child match assumes its ancestors and adds only the next, more specific distinction. Test the local question on each parent path and vary the subject and answer format. Put actionable detail in the instruction itself.

Draft .lint-anything/drafts/session/<id>/rule.md. Use YAML frontmatter with parents (immediate IDs), match and context: {on: prompt} for a human request. Match before action. For tool proposals, outcomes or replies use request, result or stop. Pure routers omit criteria and body. Instructions need criteria.true (observable violation), criteria.false (pass) and a short body. For reply checks use enforce: {event: stop}. Judge the current event. Only if a value must match the triggering event, add compare: true inside context and test identical replies under different requests.

Write examples.json as an array of {events,expect} traces starting with a prompt. Link requests and results by tool and call. Label every prefix inapplicable, inconclusive while pending, pass or violation. Include both verdicts, varied names and traces with boundary "near-miss" and "exception". Reserve a fresh pair in final.json.

For session events only, send {"action":"replay","id":"<id>"} on stdin to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js. After replay passes, use action "review" for an eligible proposal or existing rule. Keep failures inactive. Respect permissions and waivers.
