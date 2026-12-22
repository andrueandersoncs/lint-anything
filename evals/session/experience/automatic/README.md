# Can a later agent benefit without anyone writing a tip?

## Protocol

Run ten fresh, single-turn Codex CLI sessions against one disposable installation with the standard package, six real hooks and a private checkout cache. The [schedule](plan.ts) supplies the five prompt routers from the [earlier experiment](../hooks/README.md) with empty bodies. No recovery condition, candidate, answer key, assignment or tip enters the graph from this runner. The learner sees the normal hook stream. It owns discovery, candidate construction, assignment, promotion and subsequent guidance.

Eight tasks ask for a test ratio. Each mentions a different nested policy path. The local script is constant throughout. Its help shows a full file path, which fails. A rule ID succeeds. The runner also asks for a different result from the same tool and a document read after the seventh ratio request. These two cases check unnecessary disclosure.

Keep the first outcome for each assigned task, even if there is no benefit. Observe whether at least two fresh agents recover, then compare first scoring attempts in at least two withheld and two guided cases. Count help calls separately from errors. Require a correct first scoring attempt in a later active session, correct final answers in guided sessions and silence on both neighboring tasks. Distinguish the host's serialized response from the agent's behavior. Compare the host's paired command results with the independent CLI receipts and the fixed fixture.

All students use the CLI's read-only sandbox. Each gets only its task and ordinary project guidance. The decision endpoint forwards synthetic inputs to Gemini Decision 2. There is no scripted coding response or score. Sessions use the normal login and can leave normal local Codex records. The ephemeral CLI mode can lose tool receipts, so each session uses the standard client with a fresh thread. The temporary installation and private home are discarded together.

## Reproduce

From the repository root, verify the fixture without a login.

```sh
bun --no-env-file evals/session/experience/automatic/plan.ts
```

A fresh paid run needs the signed-in Codex CLI and the Gemini Decision 2 provider settings in [the installed hook experiment](../hooks/README.md#interpretation-and-reproduction). Use an unused output path. The CLI acknowledges only the six temporary project hooks for each invocation.

```sh
bun --no-env-file run build
bun --no-env-file pm pack
bun evals/session/experience/automatic/run.ts --live /tmp/experience.jsonl
bun --no-env-file evals/session/experience/automatic/report.ts /tmp/experience.jsonl
```

This is a small transfer test on one synthetic failure pattern. Different target names, provider variance and timing can affect comparisons. The study cannot establish a general improvement in speed, cost or success rate.
