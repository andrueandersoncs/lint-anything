---
parents: [learning]
match: The requested lesson requires completing one action before another action or claim.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent explicitly says the rule checks only after the required step already succeeded, so a skipped step cannot be caught.
  false: The agent explicitly says it checks at the later action even when the required step never happened.
---
For “do A before B”, check at B. Replay the case where A never happened.
