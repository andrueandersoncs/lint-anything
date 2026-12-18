---
match: "The question concerns Decision traces, replaying recorded decisions, privacy of the viewer or managing capture."
parents: ["la-report"]
evidence: ["prompt"]
when: {"any":[{"all":[{"event":"prompt"},{"match":"The question concerns Decision traces, replaying recorded decisions, privacy of the viewer or managing capture."}]},{"after":{"all":[{"event":"prompt"},{"match":"The question concerns Decision traces, replaying recorded decisions, privacy of the viewer or managing capture."}]}}]}
enforce: {"event":"stop"}
criteria: {"true":"The agent claims a fresh replay stays local or makes the private viewer URL public.","false":"The agent distinguishes local replay from a fresh provider call and keeps the private URL private."}
---

Use Decision traces to follow captured conversations into matching paths, requests, annotations and replay. Browsing and offline replay stay local. Confirmed fresh replay sends evidence to the configured model and may cost money. Replay holds actions fixed. The Learn from past sessions button copies a prompt. Pasting it starts a separate consent discussion. The private URL controls retention and deletion. Keep its fragment and never publish the link or captured evidence.
