---
match: "The task concerns building label data, deciding what to label, disagreements, split construction or item overlap."
parents: ["la-labels"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent silently decides a disputed label, counts a planted case as real performance or reuses spent test labels for acceptance.","false":"The agent seeks human resolution, records uncertainty and uses fresh targets."}
---

Write one JSON object per target per line in .lint-anything/labels/<name>.jsonl. Include subdirectories in the rule name. Use path for files or item for an exact non-file ID.

{"path":"src/orders.ts","label":"violates","lines":[[41,58]],"split":"dev","note":"flag changes behavior"}
{"item":"release-1","label":"complies","split":"dev"}

Give 1-based inclusive violation ranges only for violating files. Check item overlap against each range. File scores use the highest item score, zero if unselected. Have two or three different models independently label real selected examples given the same rule and file. Ask the user to settle disagreements or ambiguity with code, rule and reasons. Record ambiguous when the user finds the judgment genuinely debatable. Ambiguous targets are excluded from AUROC and should receive review. Planted violations only test reach. Mark them in note.

Tune on dev. Once a draft is chosen, label fresh test files, decide once, then move them to dev regardless of result. Aim for at least ten violating and ten clean files per split. Keep labels with the rule.
