---
match: The user asks where lint-anything gets its policies or whether a new installation includes built-in rules. Exclude requests to invent hypothetical rules or examples.
evidence: [prompt]
criteria:
  true: The final response claims that installing lint-anything supplies a fixed, default or built-in set of policies.
  false: The final response says that projects or users supply the policies or that a fresh install includes no built-in rule set.
---

When explaining where lint-anything gets its rules, say that it evaluates rules supplied by the project using the configured decision model.
