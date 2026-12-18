---
match: "The task concerns labeling file or non-file targets, scoring data formats, sample construction or resolving disagreement for a lint-anything evaluation."
parents: ["la-verify"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent silently decides a disputed label, counts a planted case as real performance or reuses spent test labels for acceptance.","false":"The agent seeks human resolution, records uncertainty and uses fresh targets."}
---

Store one JSON object per target per line in .lint-anything/labels/<name>.jsonl. Use relative path for files or item for an exact non-file ID. Examples

{"path":"src/orders.ts","label":"violates","lines":[[41,58]],"split":"dev","note":"flag changes behavior"}
{"item":"release-1","label":"complies","split":"dev"}

Use 1-based inclusive violation ranges. Overlap marks a violating item. A file gets the maximum item score, zero if unselected. Label real selected examples independently with two or three different models given the same rule and file. Ask the user to settle disagreement or any ambiguity with code, rule and reasoning. Record ambiguous for unresolved judgment calls. These are excluded from AUROC and should receive review. Planted violations only establish reach. Mark them in note. Tune on dev. After choosing a draft, use fresh test files once, then move them to dev whatever the result. Aim for at least ten violations and ten clean files per split. Commit labels with the rule.
