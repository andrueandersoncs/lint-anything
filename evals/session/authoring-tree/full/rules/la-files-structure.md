---
parents: [la-files]
match: >
  The user asks how to extract structured code items or grounding context for selectors using the bundled select.js helper, ASTs, ast-grep, ripgrep, multiline matches or source ranges.
evidence: [prompt]
enforce: {event: stop}
criteria:
  "true": The agent uses raw zero-based AST lines, truncates multiline locations, relies on absent dependencies or passes intermediate helper fields as finished selector items.
  "false": The answer describes or builds suitable extraction, presentation and source locations with required dependencies.
---
Use the installed selector helper or copy it to `.lint-anything/lib/select.js` so CI and teammates use the same path. Inspect first. A structural selector can pipe paths through these steps.

    skill=node_modules/@andrueandersoncs/lint-anything/skills/lint-anything
    rg --files -g '*.{ts,tsx,js,py,go}' |
      bun "$skill/scripts/select.js" functions --flags --no-call-items |
      bun "$skill/scripts/select.js" file-role |
      bun "$skill/scripts/select.js" present --no-lines

Run `bun "$skill/scripts/select.js" --help` for options. Other cutters include comments, errors, errors-go, literals, module-exports, module-state, module-outline, tests, duplicates, excerpts and whole-file. Add enclosing or blame evidence as needed. Finish with present. Its --no-lines keeps line numbers out of text for cache reuse.

AST steps need ast-grep on PATH or in ./node_modules/.bin (`bun add -d @ast-grep/cli`). For direct ast-grep JSON add one to both range line numbers. With `rg --json` use match events and jq -c. Decode non-UTF-8 lines with `(.data.lines.text // (.data.lines.bytes | @base64d))`. For multiline -U matches, trim one terminal newline and set inclusive end to line_number plus the remaining newline count.
