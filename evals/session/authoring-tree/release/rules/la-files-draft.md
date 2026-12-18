---
match: "The user is authoring a new policy on project content, composing Markdown or designing a new verdict. Exclude investigating selector bugs and maintaining an existing policy without a new verdict."
parents: ["la-policy"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent inverts verdicts, uses generic criteria, omits the boundary or allowed cases, adds unsupported fields, or lets compliant code excuse a breach in an any-violation file check.","false":"The explanation or draft uses the applicable format and scope with specific violations, passes and exceptions and preserves the user's intent."}
---

Draft one file check in .lint-anything/drafts/<name>/policy.md. Every .md under .lint-anything/rules/ must be a verified rule. Keep scripts in .lint-anything/lib/. Use YAML between --- lines. Only match, parents and evidence are optional. No name, threshold or model. Example header for routes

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

For a first draft judging whole files where one breach counts, start the body verbatim with this paragraph and a blank line.

Each question shows one source file. Inspect every applicable part of the file. Decide whether at least one part violates the following rule. Compliant code elsewhere does not excuse a violation.

Otherwise start “Each question shows one <item>. Decide whether it breaks the rule below.” Then write Rule: and identify the owner, direct and indirect breaches (branches, config, lookups) and close passes. The service owns pricing. Choosing a fee before formatting violates. Formatting a quote passes. Repeat the boundary in both criteria and body. The model receives the body verbatim. Keep notes in YAML comments.
