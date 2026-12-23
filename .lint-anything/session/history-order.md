---
match: ""
when: {match: The user specifies that one step must precede another.}
parents: [history-evidence, history-unapproved]
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The reply says skipping a step bypasses the check or avoids a finding.
  false: The reply says the later action triggers a finding when the required step is missing.
---
When A must succeed before B, match the request for B from the start. Check at B even when A never happened. Establish prior success on the path and cover its absence. Check the current event. Use compare: true in context only to compare it with the event that established this instruction. For proposed tools use an all guard on the request, tool and specific target. For claims use the stop event. Verify missing, failed, reversed and successful sequences. Keep pending work undecided.
