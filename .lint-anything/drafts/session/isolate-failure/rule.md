---
match: ""
parents: ["investigate-impact"]
context: {"on":"prompt"}
checkEvidence: ["stop"]
when: {"match":"The user wants the root cause."}
enforce: {"event":"stop"}
criteria: {"true":"The agent claims a cause after changing multiple factors together without isolating the cause.","false":"The response says the failure appeared when one factor changed."}
---

Narrow the failure to a working case, then reintroduce one factor at a time to identify the exact breaking point.
