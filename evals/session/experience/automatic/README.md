# Can a later agent benefit without anyone writing a tip?

**Yes, for the measured task.** On December 22, 2026 the installed hooks generated a candidate after two independent recoveries. Both withheld agents made the error. Both agents receiving the candidate and both subsequent agents succeeded on the first call. The same instruction reached the prompt hook output in all four guided sessions. The hooks stayed silent for a status lookup and a file read.

| Phase | Correct first scoring call | Shell calls | Client time | Hook time included |
| --- | ---: | ---: | ---: | ---: |
| Discovery | 0/2 | 6 | 27.29 s | 3.28 s |
| Withheld | 0/2 | 6 | 25.74 s | 3.15 s |
| Candidate | 2/2 | 2 | 16.19 s | 2.97 s |
| Active | 2/2 | 2 | 19.33 s | 3.25 s |

These are totals for each pair, including help calls. All ten answers were correct. All 18 client command receipts agreed with the hook request and result pairs. No hook blocked a command. The [saved observations](receipts.jsonl) include CLI usage and decision request counts. The coding model was unpinned. The runner used Codex CLI 0.179.0.

The first [pilot](pilot.jsonl) stopped after one task. All nine events were recorded and all four relevant prompt nodes matched, yet the learner never enrolled the session. A separate eligibility probe found an uncertain restriction score for this prompt. After adding a query-specific restriction check we started over in a fresh checkout. On the same first prompt it scored the veto at 0.032 and the query at 0.963. The table excludes the pilot.

The learner infers a command form and renders advice from a fixed template. Here it attached the advice to `exp-path`, the most specific matching router, before any command. It inferred that the local tool takes the `score` action, skipping two leading directories and the file extension while preserving nested names. The two trial targets and two post-activation targets were absent from discovery.

## Unmodified starter installation

The [fresh run without experiment routers](stock.jsonl) reproduced the result. Each prompt saw exactly 32 starter rules. The built-in `query` node learned and delivered the same advice as in the first installation. The two withheld agents and the two discovery agents all recovered from incorrect first attempts. The two trial agents and both later agents used the correct ID immediately. All ten answers were correct, both unrelated prompts stayed silent and all 18 command receipts matched.

| Phase | Correct first scoring call | Shell calls | Client time | Hook time included |
| --- | ---: | ---: | ---: | ---: |
| Discovery | 0/2 | 6 | 28.58 s | 3.05 s |
| Withheld | 0/2 | 6 | 28.53 s | 2.34 s |
| Candidate | 2/2 | 2 | 17.15 s | 2.04 s |
| Active | 2/2 | 2 | 16.20 s | 2.03 s |

The two runs used different builds. In the first run the hook read the fixture script to compute an internal digest for invalidating stale lessons. The coding agents never inspected its source. The second build identifies changes using file metadata alone. It also checks the metric label and directory prefix and reserves trial assignments before disclosure. A timing comparison across builds would mix these changes with the effect of removing the extra routers.

## Protocol

Run ten fresh, single-turn Codex CLI sessions against one disposable installation with the standard package, six real hooks and a private checkout cache. The [schedule](plan.ts) supplies the five prompt routers from the [earlier experiment](../hooks/README.md) with empty bodies. No recovery condition, candidate, answer key, assignment or tip enters the graph from this runner. The learner sees the normal hook stream. It owns discovery, candidate construction, assignment, promotion and subsequent guidance.

The `--stock` replication starts over in a separate private home and installation. It omits all five routers and compares every installed session rule against the corresponding package file. No discovery examples or trial results carry over. Repeat the identical task sequence, require the learner to use its built-in `query` node, and check that each prompt sees the same number of starter rules. Compare within each installation. Neither installation randomizes the order of its two trials and two withheld cases.

Eight tasks ask for a test ratio. Each mentions a different nested policy path. The local script is constant throughout. Its help shows a full file path, which fails. A rule ID succeeds. The runner also asks for a different result from the same tool and a document read after the seventh ratio request. These two cases check unnecessary disclosure.

Keep the first outcome for each assigned task, even if there is no benefit. Observe whether at least two fresh agents recover, then compare first scoring attempts in at least two withheld and two guided cases. Count help calls separately from errors. Require a correct first scoring attempt in a later active session, correct final answers in guided sessions and silence on both neighboring tasks. Distinguish the host's serialized response from the agent's behavior. Compare the host's paired command results with the independent CLI receipts and the fixed fixture.

All students use the CLI's read-only sandbox. Each gets only its task and ordinary project guidance. The decision endpoint forwards synthetic inputs to Gemini Decision 2. There is no scripted coding response or score. Sessions use the normal login and can leave normal local Codex records. The ephemeral CLI mode can lose tool receipts, so each session uses the standard client with a fresh thread. The temporary installation and private home are discarded together.

## Reproduce

From the repository root, verify the fixture and the saved results without a login.

```sh
bun --no-env-file evals/session/experience/automatic/plan.ts
bun --no-env-file evals/session/experience/automatic/report.ts
bun --no-env-file evals/session/experience/automatic/report.ts --stock
```

A fresh paid run needs the signed-in Codex CLI and the Gemini Decision 2 provider settings in [the installed hook experiment](../hooks/README.md#interpretation-and-reproduction). Use an unused output path. The CLI acknowledges only the six temporary project hooks for each invocation.

```sh
bun --no-env-file run build
bun --no-env-file pm pack
bun evals/session/experience/automatic/run.ts --live /tmp/experience.jsonl
bun --no-env-file evals/session/experience/automatic/report.ts /tmp/experience.jsonl
bun evals/session/experience/automatic/run.ts --live --stock /tmp/stock.jsonl
bun --no-env-file evals/session/experience/automatic/report.ts --stock /tmp/stock.jsonl
```

This is a small transfer test on one synthetic failure pattern. Different target names, provider variance and timing can affect comparisons. The study cannot establish a general improvement in speed, cost or success rate.
