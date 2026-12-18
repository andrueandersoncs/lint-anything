---
match: "The user wants to open the dashboard or interpret project impact, credited fixes, rule counts, feedback or recorded decisions."
parents: ["la-report"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The reply recommends sharing the private dashboard link publicly, omits its fragment when handing it over or says a fresh model replay is offline.","false":"The private link retains its fragment, and fresh model replay requires confirmation before evidence leaves the checkout."}
---

For a requested dashboard, launch from the project root.

bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts

Leave the server running. Give the full printed local URL privately, including its fragment. The link controls trace retention and deletion. Exclude the link, code, quotes and session details from shared reports. Open a project rule for feedback and fixes. Expand a rule for agent actions or replies to inspect guidance, first decisions, verified corrections and repeated feedback. Discovery counts require successful review with origin evidence. A fix needs an agent report and a passing recheck. A credited fix requires the agent to report its own correction and an independent passing recheck on the changed item with matching path, rule and model.
