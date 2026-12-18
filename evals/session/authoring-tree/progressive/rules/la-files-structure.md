---
match: "The task needs structured syntax, statement or function boundaries, or the bundled source selection utilities."
parents: ["la-selector"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent uses raw zero-based AST lines, truncates multiline locations, relies on absent dependencies or passes intermediate helper fields as finished selector items.","false":"The answer describes or builds suitable extraction, presentation and source locations with required dependencies."}
---

Inspect first. Share the installed helper path with CI or copy select.js into .lint-anything/lib/. For a Bash selector enable set -euo pipefail and handle empty searches separately.

    select_js=node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/select.js
    rg --files -g '*.{ts,tsx,js,py,go}' |
      bun "$select_js" functions --flags --no-call-items |
      bun "$select_js" file-role |
      bun "$select_js" present --no-lines

Use bun "$select_js" --help for options. Other cutters include comments, errors, errors-go, literals, module-exports, module-state, module-outline, tests, duplicates, excerpts and whole-file. Add enclosing or blame evidence as needed. Finish with present. Its --no-lines keeps line numbers out of text for cache reuse.

AST steps require ast-grep on PATH or in ./node_modules/.bin (bun add -d @ast-grep/cli). For raw ast-grep JSON add one to both range line numbers. With rg --json use match events and jq -c. Decode non-UTF-8 lines with (.data.lines.text // (.data.lines.bytes | @base64d)). For multiline -U matches, trim one terminal newline and set inclusive end to line_number plus the remaining newline count.
