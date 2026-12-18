---
match: "The user wants the lint-anything dashboard, project impact, timeline, decision traces or guidance about inspecting or replaying captured conversations."
parents: ["la-use"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The reply recommends sharing the private dashboard link publicly, omits its fragment when handing it over or says a fresh model replay is offline.","false":"The private link retains its fragment, and fresh model replay requires confirmation before evidence leaves the checkout."}
---

At the project root run bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts. Give the full printed local URL privately including the fragment. Leave the server running. Keep this link, excerpts and session details out of shared reports. The link controls trace retention and deletion. Open a file rule for feedback and fixes or expand an agent rule for guidance, initial decisions, verified corrections and repeated feedback. Discovery counts require a successful review with origin evidence. A fix needs a report and a passing recheck.

Use Decision traces to follow a conversation into the matching graph, model requests, annotations and replay. Browsing and offline replay stay local. Confirmed fresh replay sends evidence to the configured decision model and may cost money. Learn from past sessions only copies a prompt for a separate consent discussion.
