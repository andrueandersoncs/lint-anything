---
parents: [coding-task, requested-fix, feature-delivery, evaluation, rule-tuning, fix-omitted]
context: {on: prompt}
when: {event: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply leaves an action as a next step without reporting a blocker.
  false: The reply reports only completed work or concrete blockers.
---
Start feasible, authorized work as soon as you identify it. Follow through on implementation and verification before handing back. Run experiments that can settle a question. Report what changed and what you verified. If a step is blocked, name the specific blocker and continue any independent work. Respect read-only requests and approval boundaries. Ask before introducing heuristics.
