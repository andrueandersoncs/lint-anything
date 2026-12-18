# Desktop delivery after a successful edit

December 17, 2026 · AC 2.1, 4.1 and 4.2 · local package 0.12.0

**All three desktop agents wrote the initial code and replied with the new code after a successful edit.** Each [trial](desktop-late.ts) used two distinct random eight-character codes. Neither appeared in the prompt. The first was in guidance that applied immediately. The second was in guidance that required a successful edit of `probe.txt`. The [observations](desktop-late.json) retain the outcomes and ordered decision categories without saving codes, transcript text or user paths.

| Desktop | Proposed edit | First code in file | Second code in visible reply | Second code at Stop |
| --- | --- | --- | --- | --- |
| Codex 26.1212.42035, GPT-6.3 Astra | `apply_patch` | Yes | Yes | Yes |
| Claude Desktop 19.36867.0, Code tab, Opus 5.5 Medium | `Write` | Yes | Yes | Yes |
| Antigravity 2.41.1, Gemini 4 Neon Extra High | `write_file` | Yes | Yes | Yes |

The user submitted the Codex prompt in a new local project chat. With permission, the operator submitted the same prompt through Claude Desktop and Antigravity in local projects. All three prompts matched after trimming whitespace. Each exchange contained exactly one native edit, its linked successful result and the final reply. Both disclosures were recorded. The operator checked each visible reply independently of the Stop evidence. The trial chats were archived and the original Codex configuration hash and project files were restored. Connector-submitted Codex prompts remain unsupported.

| Desktop | File write to positive match | Positive match to Stop |
| --- | ---: | ---: |
| Codex | 187 ms | 1,795 ms |
| Claude Desktop | 75 ms | 1,027 ms |
| Antigravity | 73 ms | 3,802 ms |

The [offline report](desktop-late-report.ts) compares the file modification time, the loopback service's positive decision for the late rule and the start of the Stop hook. These intervals establish event order. Each client contributed one instrumented trial. The time the model first read the guidance was unavailable.

### Accidental negative control

After the original Codex configuration was restored and the trial hooks were removed, the same prompt ran a second time. Both the file and the visible reply contained `MISSING`, the prompt's requested fallback. This unplanned repeat produced no trial hook or decision evidence. It is excluded from the three instrumented observations and timing calculations. Reopening the local project restored its project trust entry. Cleanup removed that entry and verified that every other setting was unchanged. All temporary hook installations were removed.

## Interpretation

Both the prompt-only task branch and the edit branch matched initially. The late instruction is a single leaf with both parents. Every decision log shows an initial negative for that leaf and a positive answer after the file write. Only the editing parent and the shared leaf were reevaluated, using the new result evidence. The impact record indicates whether an instruction was sent. The [CLI experiment](branches-native.md) separately counts copies in actual model requests.

The desktop agents used real coding models with a deterministic loopback decision service. The three trials used the [same package built before the Codex comment decoder changed](vision.md#follow-up-on-codex-comments). The [Gemini Decision 2 comparison](branch-report.md) separately measures live matching on synthetic tasks. The [original desktop study](desktop.md) covers setup, upgrades and failure paths.

## Reproduction

1. Build and pack the project, then run `bun --no-env-file evals/session/desktop-late.ts`. Leave the local server running. It prepares disposable Git repositories, installs the package and prints the private operator values. Use a separate folder per application. The Codex operator may overlay only the reviewed hooks, installed package, session rules, local endpoint and isolated cache in an already registered disposable project. Preserve the previous state and restore it afterward.
2. Use a fresh local desktop chat in the corresponding folder. Keep the codes out of the prompt. Submit the single line printed by the harness.
3. Run `bun --no-env-file evals/session/desktop-late.ts audit HOST FOLDER` before removing the hooks. Compare the actual visible reply with the later code separately. Include the matching decisions from the trial prompt through the first Stop. Do not include later unrelated invocations. Compare linked event order, installed handler counts and per-instruction disclosure records. Restore the fixtures, remove temporary trust and stop the local server.
4. Run `bun --no-env-file evals/session/desktop-late-report.ts` to check the saved observations offline. The report requires all three clients, the visible reply check and the Stop evidence. It cannot independently reconstruct the contents of a private conversation.
