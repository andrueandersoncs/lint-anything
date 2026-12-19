## Check our own development session

When changing hooks, learning, or evaluation behavior, compare the behavior of this checkout with the packaged experiment. In Codex, collect each background command's final result with `write_stdin` even if its output went to a log. A finished process can still be missing its result hook. Respect commands intended to stay running.

Before reporting, run `bun --no-env-file evals/session/regression/dogfood.ts` in the current checkout. Review installed build drift, unpaired calls, the previous completed turn and whether the expected guidance or correction occurred. Inspect any discrepancy in the local trace and turn reproducible gaps into synthetic cases. Keep raw conversation data private. Separate observations on the development installation from public release evidence. See [the local procedure](evals/session/regression/README.md#check-the-live-development-session).
