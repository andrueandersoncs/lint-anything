---
parents: [la-files]
match: >
  The request concerns lint-anything selector execution, shell portability, environment, concurrency, timeouts, search commands or troubleshooting failed, unexpectedly empty or silently successful pipelines.
evidence: [prompt]
enforce: {event: stop}
criteria:
  "true": The answer assumes Bash or pipefail by default, hides real errors, relies on excluded environment variables or trusts empty output without diagnosing the pipeline.
  "false": The answer respects the actual execution environment and distinguishes expected no-match exits from hidden errors when applicable.
---
Inspect before running. The CLI uses `sh -c` in the current directory, no arguments, empty stdin. It inherits the environment including .env except names starting with CLOUDFLARE_ or LINT_ANYTHING_. A nonzero exit stops the run. Only then is stderr shown, capped at 500 characters. Keep diagnostics on stderr and JSONL on stdout. The 10-minute timeout kills child processes too. Up to eight rules run concurrently. Avoid shared temp files. Byte-identical select strings share one execution per run.

Test by hand from the project root with stdin redirected from `/dev/null`. Inspect and count actual items. Default sh has no pipefail. A bad regex or missing command piped into jq can silently yield zero items and exit 0. Check each stage. The project supplies rg, jq and ast-grep. A missing final command exits 127. Search tools may exit 1 for no matches. Handle that status specifically and propagate genuine errors. Use POSIX sh or explicitly run a Bash script such as `bash .lint-anything/lib/x.sh` with `set -euo pipefail`. Use literal `select: |` since folded YAML can extend comments. Avoid `rg --hidden` or exclude .git, .lint-anything and .env* explicitly.
