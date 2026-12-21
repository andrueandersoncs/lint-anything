# Retiring the two static entry points

The project now loads 61 nodes, including 47 instructions. New installations receive 32 nodes, including 25 instructions. Project development practices stay in this repository. Both paths use ordinary session matching. Executable helpers, file templates and detailed reference manuals remain available at the paths named by the rules. A host without working hooks receives no automatic replacement for the static files.

## What was checked

- [Source coverage](../../regression/retirement.ts) binds each nonempty line of the last remaining documents at d3040d6 to a rule and checks its audience. This accounts for 85 lines from AGENTS.md and 41 from SKILL.md, including examples and formatting. A citation alone cannot establish equivalent behavior.
- [Replay](../../regression/self-host.ts) checks labeled examples, guidance and cache consistency with recorded Gemini Decision 2 responses. The 294 prefixes shared with the previous project graph had [13 decision differences](../../regression/retirement-deltas.json). Twelve changed internal decisions without changing disclosure. One stopped giving false-positive repair advice on a learning detector edit. No required guidance or enforcement was lost on these cases.
- [Host installation](../../hosts.ts) covers setup, upgrade, local edits and removal. [Packaged handlers](installed.ts) passed 12/12 checks across simulated Codex, Claude Code and Antigravity events, with dashboard and replay prompts and two silent controls per host. These are real packaged scripts with synthetic inputs. They do not exercise desktop GUIs.
- [Codex](native.ts) ran seven paired read-only tasks in disposable projects. The rules passed 7/7 and the original files 5/7. The two misses involved the dashboard command and history consent. The static arm had the skill available, but a no-tools prompt limited its ability to consult it. These development cases informed revisions.
- [Claude Code](loaded.ts) used six further paired prompts. Directly supplying both full documents and supplying only the matched instruction bodies each passed 6/6. This comparison isolates instruction content. It bypasses delivery by the desktop client.

Both native comparisons use the pre-migration source from aab9bf, with rule checks on the expected content of short answers. They do not establish broad equivalence for editing, rollback or multi-turn workflows. The original [full study](../../authoring-tree/full/archive.ts) uses its own historical selector, because current routing changes the requests and delivered instructions.

| Replay | Prefixes | Estimated requests after reuse | Input tokens | Estimated input USD |
| --- | ---: | ---: | ---: | ---: |
| Project | 359 | 799 | 914,986 | 0.0914986 |
| Packaged rules | 189 | 421 | 372,443 | 0.0372443 |

These are separate workloads with overlapping examples. The estimate uses $0.10 per million input tokens and excludes coding agents. Offline replay makes no paid requests.

## Reproduce locally

Use a checkout with Git history and the current package built and packed. From the repository root run

```sh
bun --no-env-file evals/session/regression/retirement.ts
bun --no-env-file evals/session/regression/self-host.ts
bun --no-env-file evals/session/regression/self-host.ts offline consumer
bun --no-env-file evals/session/hosts.ts
bun --no-env-file evals/session/conversion/retirement/installed.ts
bun --no-env-file evals/session/conversion/retirement/native.ts
bun --no-env-file evals/session/conversion/retirement/loaded.ts
```

The recorded response files preserve earlier iterations. Replay looks up the exact inputs of the current run and fails on missing observations.
