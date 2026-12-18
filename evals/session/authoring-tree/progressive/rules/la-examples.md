---
match: "Preparing or running file replay, creating examples for file rules, or correcting a false alarm or missed violation."
parents: ["la-validate"]
evidence: ["prompt"]
when: {"any":[{"all":[{"event":"prompt"},{"match":"Preparing or running file replay, creating examples for file rules, or correcting a false alarm or missed violation."}]},{"after":{"all":[{"event":"prompt"},{"match":"Preparing or running file replay, creating examples for file rules, or correcting a false alarm or missed violation."}]}}]}
---
