---
match: "The user needs the JSON structure or a worked example of the before and after revisions and extra replay cases for a file."
parents: ["la-examples"]
evidence: ["prompt"]
when: {"any":[{"all":[{"event":"prompt"},{"match":"The user needs the JSON structure or a worked example of the before and after revisions and extra replay cases for a file."}]},{"after":{"all":[{"event":"prompt"},{"match":"The user needs the JSON structure or a worked example of the before and after revisions and extra replay cases for a file."}]}}]}
enforce: {"event":"stop"}
criteria: {"true":"A replay fixture lacks an expected revision, 1-based location or label on an extra case.","false":"The pair has both revisions and the extra cases have names, locations and expected results."}
---

Use a relative path, distinct before (violation) and after (pass) sources and 1-based lines. Extra cases need unique names.

{"path":"src/routes/cart.ts","before":{"source":"const fee = vip ? 0 : 5","line":1},"after":{"source":"const fee = pricing.quote(cart)","line":1},"cases":[{"name":"display","expect":"pass","path":"src/routes/cart.ts","source":"show(quote.toFixed(2))","line":1}]} The expected labels are violation for before and pass for after. Each additional case has expect pass or violation.
