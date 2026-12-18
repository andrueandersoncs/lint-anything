---
match: "Debugging shell failures, pipelines, empty output, environment, or selector execution."
parents: ["la-selector"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The answer assumes Bash or pipefail by default, hides real errors, relies on excluded environment variables or trusts empty output without diagnosing the pipeline.","false":"The answer respects the actual execution environment and distinguishes expected no-match exits from hidden errors when applicable."}
---

Inspect the selector and dependencies before running. The CLI uses sh -c in the current directory with no arguments and empty stdin. It inherits the environment including .env except names starting CLOUDFLARE_ or LINT_ANYTHING_. Nonzero exit stops the run and shows up to 500 characters of stderr. Keep diagnostics there and JSONL on stdout. A ten-minute timeout kills child processes too. Up to eight rules run concurrently. Avoid shared temp files. Byte-identical select strings share one execution per run.

Test each stage from the project root with < /dev/null. Inspect and count items. The project must provide rg, jq and ast-grep. A missing final command exits 127. Plain sh lacks reliable pipefail. A bad regex piped into jq can yield zero items and exit 0. Use POSIX sh or call bash .lint-anything/lib/x.sh with set -euo pipefail. For searches handle no matches separately, e.g.

{ rg --json TODO -g '*.ts' || [ "$?" -eq 1 ]; } | jq -c 'select(.type == "match")'

This illustrates Bash error handling only. Convert matches to actual items. Use literal select: | because folded YAML can extend comments. Avoid rg --hidden or exclude .git, .lint-anything and .env* explicitly.
