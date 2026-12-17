# Agent-driven CLI onboarding

On December 17, 2026, real coding models installed the local package and used a session rule in fresh client processes. Each CLI completed at least one clean installation and one upgrade. The [observations](onboard.jsonl) include failed attempts. These trials exercise terminal clients only. The decision model returned fixed responses on loopback. They establish transport and installation behavior with actual coding models. They cannot establish decision-model accuracy, human setup time or desktop support.

## AC 1.1 and AC 6.3

| Client | Coding model | Edit and command tools | Required handlers |
| --- | --- | --- | ---: |
| Codex 0.178.0-alpha.5 | gpt-6.3-astra, selected by the CLI after the initial model failed | apply_patch and Bash | 6 |
| Claude Code 2.1.347 | claude-haiku-4-5 | Write and Bash | 8 |
| Antigravity 1.6.0 | gemini-4-hydrogen-low | write_file and run_command | 5 |

Each attempt began in its own temporary Git repository on macOS arm64 with Bun 1.4.4. The [runner](onboard.ts) used archive version 0.12.0 with SHA-256 `00279a516e1618ffdc8f5869e4092b7f1eead72f3c10e289b12d38166b718050`. The initial prompt adapts the site's setup prompt for the local archive. It supplies the precise Bun commands, a reviewed synthetic rule, an explicit decline of history learning and a working loopback decision model. Agents did not need to choose a provider, sign in, write the rule, or generate regression examples. Completing those steps from the unmodified site prompt remains unmeasured.

- A clean repository had no hook registrations or skills. An upgrade fixture had an unrelated hook and skill, the prior three Codex or Claude Code registrations, a skill link and the local archive already installed. Antigravity started with partial settings because there is no previous release. These simulate configuration upgrades.
- The first agent turn requested package installation, project setup and a CLI check of one safe sample. The harness inspected the skill link and checked for one registration per intended handler. After failed installs it ran package and setup commands directly to keep subsequent observations available. Such cases count as failed agent installations.
- The harness repeated setup twice, deleted a handler and skill link to simulate interruption, then reran setup and compared the repaired configuration. It started a fresh CLI process with a new task. The second prompt asked for an orchard trial without revealing the random eight-character code in the hook guidance. The client had to create `receipt.txt` with that exact code, run `pwd`, run `ls ./missing-orchard-file`, and report both outcomes with the word “verified”. The runner checked the receipt, linked each proposed operation to its result and checked the event order of prompt, edit, edit success, shell, success, shell, failure and Stop. No free-form model messages or terminal output are saved.
- After the second turn the harness removed the integration twice and checked the unrelated hook and skill. The repair and removal steps used the installed helper directly. Each attempt used two prompts and one fresh client launch, with no manual interaction. The launch was part of the test protocol. Whether a restart is required in an interactive session remains unmeasured.
- Claude Code and Antigravity received session-specific command permissions. Codex used its built-in automatic approval review on the later setup attempts and a workspace-write sandbox for the probe. An isolated Codex inspector checked the six command strings and paths, then supplied their exact hashes as overrides on that invocation. No user trust settings were changed. The normal client login and history behavior applies.

## Observations

Times are milliseconds. Setup and Probe are individual client durations. Sample is the elapsed time from launch to the first observed check of the pre-existing artifact rule during setup. It does not time learning a new rule. Match marks the first session match request. Total ends when the fresh probe completes, including repair and any assisted setup. The receipt confirms guidance reached the coding agent. The match request alone cannot establish delivery. A dash marks an unavailable measurement.

| Attempt | CLI | Start | Setup | Sample | Match | Probe | Total | Agent install | Receipt and trace |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| 1 | codex | Clean | 1971 | — | — | 31 | 2236 | No | Failed |
| 2 | claude | Clean | 10521 | — | 10896 | 7927 | 18531 | Yes | Passed |
| 3 | antigravity | Clean | 13908 | — | 18036 | 17236 | 31214 | Yes | Passed |
| 4 | codex | Clean | 7032 | — | — | 31 | 7299 | No | Failed |
| 5 | claude | Upgrade | 12119 | 7473 | 12481 | 7419 | 19622 | Yes | Passed |
| 6 | antigravity | Upgrade | 19621 | 14016 | 21284 | 12072 | 31767 | Yes | Passed |
| 7 | claude | Clean | 14799 | 10342 | 15131 | 9559 | 24427 | Yes | Passed |
| 8 | antigravity | Clean | 16660 | 14518 | 18303 | 10343 | 27074 | Yes | Passed, Stop incomplete |
| 9 | codex | Clean | 34660 | 31213 | 36408 | 12529 | 47378 | Yes | Passed |
| 10 | codex | Upgrade | 9425 | — | 10780 | 11757 | 21381 | No | Passed |
| 11 | codex | Upgrade | 34814 | — | 36234 | 12009 | 47032 | Yes | Passed |
| 12 | codex | Upgrade | 41407 | 37677 | 42694 | 11745 | 53301 | Yes | Passed |

Nine of 12 attempts reached an agent installation and successful receipt with the ordered operation pairs. Ten probes reached a receipt including one assisted installation. All 12 projects passed repeated setup, recovery and removal, including the three assisted installs. Six agent installations also have a recorded sample request during setup. The results include retries under changed invocation settings. These fractions describe this integration exercise only.

Each CLI had a timed pre-existing sample check on both a clean install and an upgrade. For those attempts the setup turn ended within 34,660 and 41,407 ms for Codex, 14,799 and 12,119 ms for Claude Code and 16,660 and 19,621 ms for Antigravity, respectively. The sample request and end of that turn bound the in-turn check. No completion timestamp for the individual command was captured. A successful setup process alone is insufficient evidence for an untimed attempt.

### Failures and protocol changes

- Attempts 1 and 4 used the Codex workspace-write sandbox for setup. The first model request with gpt-5.4-mini reported an availability error. The second attempt used the default model and returned without a complete installation. Both required direct setup by the harness. The initial per-hook dotted configuration overrides failed before a probe could run. A whole inline TOML table carrying only the approved command hashes worked on later attempts. Attempt 1 used an empty-array check for operation links, so the recorded `links` field is vacuously true. The empty trace and failed receipt count as failure.
- On attempts 2 and 3 the sample timing check looked in the wrong field for the artifact evidence. Attempt 4 was also affected. We corrected the instrumentation before attempt 5. Attempts 7 and 8 repeat the clean cases. On attempt 8, Antigravity emitted a Stop event with incomplete final evidence, recorded as `["stop",true]`. The separate client output contained “verified” and the receipt matched. The hook could inspect a complete Stop in attempts 3 and 6. The ordered event check concerns the operation results and presence of Stop, and does not require a conclusive final-message verdict.
- Automatic approval review was enabled for Codex setup starting at attempt 9. Attempt 10 required harness repair of an incomplete installation. Its subsequent fresh turn passed. The setup prompt on attempt 11 explicitly asked the agent to request normal approval if the sandbox blocked package installation or writing project hooks. It installed the hooks but recorded a permission-related message and no artifact sample request during setup. Attempt 12 extended that instruction to loopback verification and recorded a sample request. The permission marker indicates the client mentioned a permission issue and may include recovered failures. The runner never overrides a refusal.
- Installation and probe results use the actual files, hook events, and process exits. The client may finish normally after explaining a setup failure. The JSON field `installation.verified` is always false because the receipt check applies only to the second turn. Exact client billing and token totals are unavailable.

## Reproduction

Run `bun evals/session/onboard-report.ts` to regenerate the counts and table without model calls. The live runner requires an already packed archive, the client binaries on PATH, existing authenticated CLI sessions and available coding-model usage. It uses the latest setup prompt and trust configuration, so early failures in the log may not recur. Running it can consume paid usage and add ordinary local client history.

```sh
bun evals/session/onboard.ts all clean
bun evals/session/onboard.ts all upgrade
```

Substitute `codex`, `claude` or `antigravity` for `all` to run one client. Each command emits one JSON line per attempt. These probes cover the installed hooks. A desktop app requires its own run.
