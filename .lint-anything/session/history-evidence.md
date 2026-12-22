---
parents: [history-learning]
match: The task includes learning a reusable practice or drafting a standing rule.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The response says a practice was activated solely from one historical session or copies of it.
  false: The response keeps a single-source idea inactive or identifies independent support from multiple sessions.
---
Separate independent instructions even in one message. Check other sessions for support, exceptions and reversals. Keep one-off requests inactive. Copies and repeats within a session add no support.
