---
match: "An existing candidate for a convention in project files needs attention or a new uncertain file convention needs a candidate. A practice about agent work is ineligible."
parents: ["la-feedback"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent counts conflict or repetition as independent support, reopens expired records, leaks raw feedback, delays verification for lack of a guide or promotes without replaying every supporting example.","false":"The agent keeps unresolved candidates inactive, counts independent sessions and explains or performs evidence-based verification at the threshold."}
---

For uncertain file conventions, check .lint-anything/candidates/ first. Reuse the ID across files and agents. New IDs match ^[a-z0-9][a-z0-9-]{0,79}$. Skip dismissed, promoted and expired records, including those expiring today.

Save each safe correction pair as replay JSON at .lint-anything/drafts/<id>/evidence/<session>-<example>.json. Use the exact hook session as prefix and cite the filename, path, line and change. From the Git root, substitute the current tokens and concise one-line summaries. Keep prompts and credentials private.

bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/candidates.js <<'JSON'
{"id":"dates","session":"<session>","source":"<source>","principle":"Reuse the date formatter.","scope":"Receipts","rationale":"Consistent dates","example":"receipt.ts:4 now uses formatDate, see <session>-date.json","conflict":false}
JSON

Use a supplied source once for its supporting lesson only. For narrowing or contradiction reuse the existing ID, omit source, describe the exception and set conflict true. Conflicts add no support and prevent promotion. Count each session once. Two independent sessions trigger immediate verification of the narrowest shared rule against every example, even without a guide. Pass candidate set to its ID to review.js. Failed reviews stay pending. Report the record path.
