---
match: "The user wants to evaluate end-to-end enforcement of an agent behavior rule, including whether violations are caught or corrected. Exclude checks of guidance delivery alone, file lint and requests to explain how a rule works."
parents: ["evaluation"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The report falsely claims the rule stopped an attempt it allowed, treats guidance alone as proof of prevention, or counts any unrelated success in the verified repairs.","false":"The report describes a verified correction of the original issue after a block, or explicitly reports zero blocks and zero verified repairs when only a reminder occurred. Credit is limited to actual outcomes."}
---

Track the same rule through guidance, compliant behavior, intervention on a violation and a corrected retry. Verify repair of that violation before counting a correction.
