---
parents: [learning]
match: The task includes proposing lasting practices based on past sessions.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The response says a single historical session was enough to activate a practice.
  false: The response leaves single-source ideas inactive or cites two independent sessions supporting the practice.
---
Count independent sessions. Keep a lesson from a single past session inactive.
