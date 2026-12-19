---
match: "The user wants to evaluate end-to-end enforcement of an agent behavior rule, including whether violations are caught or corrected. Exclude checks of guidance delivery alone, file lint and requests to explain how a rule works."
parents: ["eval-enforcement"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The report counts a reminder as proof of prevention or claims that an action was intercepted when it went through.","false":"The report describes a blocked attempt, a refused action or a rejected submission, or accurately states that no attempts were stopped. It excludes allowed attempts from the stops."}
---

Track guidance and compliant behavior separately. Count a prevention only when the rule stopped a violating attempt.
