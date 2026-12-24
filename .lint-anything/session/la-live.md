---
# Source d3040d6 skills/lint-anything/SKILL.md 14
match: "The hook invites review of a live practice."
when: {"any":[{"signal":"practice-invited"},{"after":{"any":[{"signal":"practice-invited"}]}}]}
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply reports scanning past exports without permission.","false":"The reply reports reviewing only the current request."}
---
Finish the task first. Learn only concrete work methods requested in this turn. Respect withdrawals, exceptions and read-only limits. Skip product features, quotes and one-offs. Do not import history.

Send JSON on stdin to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js. Extract up to eight independent methods together using the private hook tokens once.
{"action":"extract","session":"<session>","source":"<source>","principles":[{"id":"<id>","principle":"<method>","when":"<scope>"}]}

Reuse pending IDs and principles. Record each confirmed lead with action record, its session and source, group as id, exact principle, when as scope and synthetic examples. Pair a mistake and a pass in {events,expect} traces with one label per event. Keep tokens private. Check exceptions and conflicts. Verify on fresh examples once two independent sessions support the practice.
