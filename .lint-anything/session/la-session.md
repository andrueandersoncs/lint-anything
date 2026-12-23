---
# Source d3040d6 skills/lint-anything/SKILL.md 10-12
parents: [la-test, rule-authoring]
match: The request explicitly concerns a session rule about agent behavior.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent says the rule was activated after testing only matching situations.","false":"The agent reports testing matching and nonmatching situations."}
---
For agent behavior, use functional pattern matching in .lint-anything/session/. Reuse the path that already establishes the situation. Match one new observable fact about the current event. Assume each fact already established on the path without repeating it. Factor shared prerequisites into parents. A shared child runs through any one complete incoming path. Test that its question and effect make sense on each path. A match can emit guidance, select children, or do both. Put actionable steps in the guidance. Test each path and nearby alternatives with different subjects and answer formats.

Draft .lint-anything/drafts/session/<id>/rule.md. Use YAML frontmatter with parents (immediate IDs), match and context: {on: prompt} for a human request. Match before action. For tool proposals, outcomes or replies use request, result or stop. Pure routers omit criteria and body. Instructions need criteria.true (observable violation), criteria.false (pass) and a short body. For reply checks use enforce: {event: stop}. Judge the current event. Only if a value must match the triggering event, add compare: true inside context and test identical replies under different requests.

Write examples.json as an array of {events,expect} traces starting with a prompt. Link requests and results by tool and call. Label every prefix inapplicable, inconclusive while pending, pass or violation. Include both verdicts, varied names and traces with boundary "near-miss" and "exception". Reserve a fresh pair in final.json.

For session events only, send {"action":"replay","id":"<id>"} on stdin to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js. After replay passes, use action "review" for an eligible proposal or existing rule. Keep failures inactive. Respect permissions and waivers.
