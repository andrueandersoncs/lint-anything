---
match: "The task is about lint-anything agent behavior rules, including session graph maintenance, disputes, designing a practice, or how to handle a learning invitation. Exclude ordinary work requests and file checks."
evidence: ["prompt"]
when: {"any":[{"all":[{"event":"prompt"},{"match":"The message is about session rules or learning about the agent's behavior, including Session practices and reorganizing a session graph."}]},{"after":{"all":[{"event":"prompt"},{"match":"The message is about session rules or learning about the agent's behavior, including Session practices and reorganizing a session graph."}]}}]}
---
