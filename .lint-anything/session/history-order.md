---
parents: [history-learning]
match: The practice being learned requires completing one step before another action or claim.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The report says that performing the later action without the prerequisite goes undetected.
  false: The report confirms that the rule catches a skipped step when the later action occurs.
---
When A must succeed before B, match the request for B from the start. Check at B even when A never happened. A contextual verdict sees only the current event. Establish prior success on the path and cover the case where it is absent. Retain an evidence window if a comparison needs both operations. For proposed tools use an all guard on the request, tool and specific target. For claims use the stop event. Verify missing, failed, reversed and successful sequences. Keep pending work undecided.
