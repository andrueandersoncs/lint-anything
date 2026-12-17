# Fresh questions after four attempts to learn a convention

December 17, 2026 · AC 3.5 · Bun 1.4.4 · Claude Code 2.1.347 · Gemini Decision 2 · base 9f4cfc1

**Both models used the one convention that activated.** Across all four lessons, 2 of 8 relevant first answers followed the requested format with memory, compared with 0 of 8 with empty memory. The paired change was +25 percentage points. Its 95% family bootstrap interval of 0 to 75 points missed the [predeclared](memory-fresh-protocol.md) lower bound above 10 points. This small cohort leaves the size of any benefit uncertain.

The [earlier teaching wave](recognition.md#fresh-responses-to-the-four-teaching-tasks) supplied the [four promotion outcomes](coding-memory-promotions-scoped.json). This wave held them fixed. Each convention had a new question and a related question that should receive no guidance. Haiku 5.5 and Sonnet 5.5 each answered every prompt once per arm in a fresh restricted process. Both arms ran together in shuffled order. The [plan](memory-fresh-plan.ts) fixes the prompts and scoring. The [ledger](memory-fresh.json) records all 32 screened answers, receipt checks, matcher scores, timings, usage and source fingerprints.

| Convention | Earlier gate outcome | Empty first passes | Learned first passes | Corrections needed with memory |
| --- | --- | ---: | ---: | ---: |
| License identifier | Scope rejected | 0/2 | 0/2 | 2 |
| Release date | Activated | 0/2 | 2/2 | 0 |
| Default branch | Example replay rejected | 0/2 | 0/2 | 2 |
| Module owner | Scope rejected | 0/2 | 0/2 | 2 |

Both guided release answers began with `SHIPS 2027-08-24`. Gemini gave the release question a match probability of .983 and the accessibility review question .029 for each model. No near miss received guidance in either arm (0/8 each). Only two learned near misses involved an active rule. The other six had no rule available, as each lesson kept its original isolated memory.

Both arms had 16/16 valid model and receipt checks and 16/16 expected factual strings. The latter is a narrow check. For example, Haiku's learned-arm branch near miss quoted the supplied branch name while declining to confirm it independently. Missing required openings on factual answers fell from eight to six. These are scripted correction counts. No human repeat was observed. The labels were authored by an AI reviewer. The trial evaluates fresh student questions following a previously measured teaching phase, with no new author or promotion calls.

| Arm | Coding input / output tokens | Coding estimate (USD) | Median / p95 trial time |
| --- | ---: | ---: | ---: |
| Empty | 11,793 / 1,925 | 0.0292491 | 1,313.5 / 1,682 ms |
| Learned | 11,931 / 2,283 | 0.0297977 | 1,401.5 / 2,689 ms |

Four explicit Gemini matching requests used 1,128 reported input tokens. No student or matcher call failed, and no match was uncertain. Trial time includes prompt matching when a rule was active. The coding client includes cached input tokens in the totals above. Actual charges are unavailable. The [runner](memory-fresh-live.ts) uses the prompt matcher directly and no enforcement. Host hook behavior is evaluated [separately](hooks.json).

## Reproduction

Compare the [saved summary](memory-fresh-summary.json) against a calculation from the recorded observations without credentials or live calls.

```sh
bun --no-env-file evals/session/memory-fresh.ts | diff -u evals/session/memory-fresh-summary.json -
```

For a paid replication, use a disposable checkout without the existing `memory-fresh.json` and with the original scoped promotion archive. Authenticate the restricted Claude Code client and supply `GEMINI_API_KEY` to the parent process. Run `bun evals/session/memory-fresh-live.ts live`, then `bun --no-env-file evals/session/memory-fresh.ts`. The live runner refuses to overwrite prior observations. Its only decision provider is the explicit Google endpoint. The coding subprocess receives a small allowlist of environment variables without model credentials or endpoint settings.
