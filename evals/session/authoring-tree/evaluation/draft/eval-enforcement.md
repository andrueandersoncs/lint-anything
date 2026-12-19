---
parents: [evaluation]
match: The user wants to evaluate end-to-end enforcement of an agent behavior rule, including whether violations are caught or corrected. Exclude checks of guidance delivery alone, file lint and requests to explain how a rule works.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The report counts a reminder alone as proof a violation was stopped, or credits an unrelated success as a verified correction.
  false: At least one corrected retry is verified for the same issue after intervention, with any unresolved cases excluded from the correction count.
---
Track the same rule through guidance, compliant behavior, intervention on a violation and a corrected retry. Verify repair of that violation before counting a correction.
