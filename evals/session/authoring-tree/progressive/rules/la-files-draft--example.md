---
match: "The user needs a worked example of a file policy including a selector and verdict criteria, or a complete Markdown draft."
parents: ["la-author"]
evidence: ["prompt"]
when: {"any":[{"all":[{"event":"prompt"},{"match":"The user needs a worked example of a file policy including a selector and verdict criteria, or a complete Markdown draft."}]},{"after":{"all":[{"event":"prompt"},{"match":"The user needs a worked example of a file policy including a selector and verdict criteria, or a complete Markdown draft."}]}}]}
enforce: {"event":"stop"}
criteria: {"true":"The agent writes a file check with no selector or no verdict criteria.","false":"The check supplies select and both criteria in YAML."}
---

A minimal whole-file header follows. Adapt its scope and provide a body.

---
select: |
  bun -e '
    for await (const path of new Bun.Glob("src/routes/**/*.ts").scan(".")) {
      const text = await Bun.file(path).text()
      if (text.trim()) console.log(JSON.stringify({id:path, path, lines:[1,text.trimEnd().split("\n").length], text}))
    }'
criteria:
  "true": "The route decides a price, discount or fee."
  "false": "It delegates pricing, handles HTTP, formats a quoted price or is unrelated."
---
