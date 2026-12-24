---
match: ""
parents: ["review-choices","review-assumptions","review-feedback"]
context: {"on":"prompt"}
checkEvidence: ["stop"]
when: {"event":"prompt"}
enforce: {"event":"stop"}
criteria:
  true: The answer contains only vague labels or counts without examples.
  false: The reply describes an example or explains a consequence.
---

Explain each review finding through an example and its consequence. Include a recommendation and enough context to judge it without the code. For decisions, compare alternatives, costs and mitigations.
