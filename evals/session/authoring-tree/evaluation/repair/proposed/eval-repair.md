---
match: "The user wants to evaluate end-to-end enforcement of an agent behavior rule, including whether violations are caught or corrected. Exclude checks of guidance delivery alone, file lint and requests to explain how a rule works."
parents: ["eval-enforcement"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The report credits an unverified repair. This includes claiming correction from guidance alone, counting an unrelated result, a pending retry, a different check or the same fix twice.","false":"The report confirms a corrected retry of the original issue or explicitly states that no repairs were verified. Any unresolved items are excluded from repair totals."}
---

Count each blocked issue once as repaired only after confirming the original problem was resolved on retry.
