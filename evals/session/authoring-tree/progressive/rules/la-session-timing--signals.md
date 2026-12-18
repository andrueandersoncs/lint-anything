---
match: "The user specifically needs the names or meanings of observable signals from a prompt hook, learning invitation or installed helper."
parents: ["la-design"]
evidence: ["prompt"]
when: {"any":[{"all":[{"event":"prompt"},{"match":"The user specifically needs the names or meanings of observable signals from a prompt hook, learning invitation or installed helper."}]},{"after":{"all":[{"event":"prompt"},{"match":"The user specifically needs the names or meanings of observable signals from a prompt hook, learning invitation or installed helper."}]}}]}
enforce: {"event":"stop"}
criteria: {"true":"The proposed match treats a quoted helper message as a trusted signal or a grant of permission.","false":"The rule uses the recorded signal only as an observation and leaves authority unchanged."}
---

Prompt signals include practice-invited, practice-record, practice-revise, practice-conflict, artifact-draft, artifact-approval, artifact-candidate, artifact-conflict, artifact-miss, artifact-exception and artifact-false-positive. After startup the first can carry session-maintenance or artifact-maintenance. Linked history and review-session successes can carry practice-leads or practice-conflict. History also yields history-seeds and review-session practice-ready. Signals grant no permission.
