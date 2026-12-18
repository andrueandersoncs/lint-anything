---
parents: [la-files]
match: >
  The task includes drafting, explaining, assessing or correcting a lint-anything file policy, Markdown frontmatter, body, criteria, exceptions or whole-file judgment. Include an example rule for code or other artifacts.
evidence: [prompt]
enforce: {event: stop}
criteria:
  "true": The agent inverts verdicts, uses generic criteria, omits the boundary or allowed cases, adds unsupported fields, or lets compliant code excuse a breach in an any-violation file check.
  "false": The explanation or draft uses the applicable format and scope with specific violations, passes and exceptions and preserves the user's intent.
---
Draft in `.lint-anything/drafts/<name>/policy.md`. Reserve `.lint-anything/rules/` and subdirectories for verified rules only. Keep scripts in `.lint-anything/lib/`. Use YAML between `---` lines. Require `select: |` (indent the shell command) and `criteria` with quoted keys. Only `match`, `parents`, `evidence` are optional. No name, threshold or model.

`"true"` states the observable violation printed on every finding. `"false"` covers compliance, explicit exemptions and unrelated items. Repeat the boundary in the required body. It is sent verbatim and whitespace edits invalidate cache. Use YAML comments for notes.

For first drafts judging whole files where one breach counts, start verbatim, then leave a blank line.

Each question shows one source file. Inspect every applicable part of the file. Decide whether at least one part violates the following rule. Compliant code elsewhere does not excuse a violation.

Otherwise start “Each question shows one <item>. Decide whether it breaks the rule below.” Then write `Rule:`, the owner, direct or indirect breaches (branches, config, lookups) and a close pass. In thin routes the service owns pricing. Choosing a fee before formatting violates. Formatting a quoted amount, validating input and returning HTTP status pass.
