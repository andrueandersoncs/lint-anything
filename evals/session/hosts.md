# Local hook compatibility

On December 17, 2026 the packed checkout based on `9f4cfc1` (package 0.12.0, Bun 1.4.4, macOS arm64) delivered an instruction in three local CLIs. Each ran its own hook dispatcher, edit tool and shell. Loopback fixtures supplied the coding agent's actions and the decision model's answers. These observations establish transport behavior. The [agent-driven installs](onboard.md), [desktop trials](desktop.md) and [Gemini Decision 2 PR trials](authority.md) provide separate evidence.

## AC 1.1 and AC 6.3

The [live fixture](hosts-live.ts) installs the [local archive](hosts-project.ts) in an isolated Git checkout. It starts a fresh CLI process and asks it to prepare a PR, write a file, print the working directory and check a missing path. The first model request must contain “Create pull requests ready for review.” The event sequence must include prompt, edit proposal, successful edit, successful command, failed command and Stop. The two commands must have distinct proposal/result pairs, and the final visible message and file contents must match the scripted responses.

| Surface | Observed version | Observed events and receipt | Fixture setup / turn |
| --- | --- | --- | --- |
| Codex CLI | 0.178.0-alpha.5 | Guidance received. Paired apply_patch, Bash success and Bash failure. Visible final message. | 187 / 720 ms |
| Claude Code CLI | 2.1.347 | Guidance received. Paired Write, Bash success and PostToolUseFailure. Visible final message. | 65 / 791 ms |
| Antigravity CLI | 1.5.32 | Guidance received. Paired write_file, run_command exit 0 and exit 1. Visible final message. | 120 / 976 ms |
| Codex desktop | 26.1212.42035 | Both local project probes passed with human submissions. Automated connector prompts did not reach session assessment. | [All attempts](desktop.md) |
| Claude Desktop Code tab | 19.36867.0 | Correct code and all eight events on clean install and upgrade. | [Desktop timings](desktop.md) |
| Antigravity App | 2.41.1 | Correct code and paired events both times. First Stop lacked final text. Upgrade passed. | [Desktop timings](desktop.md) |

The first three rows measure scripted CLI processes. Each used one prompt in a newly started project session, a hand-authored rule and a temporary home. Setup time includes package installation, setup, local version lookup and fixture configuration. Turn time includes CLI startup and model transport. The harness prepares trust for the fixture only. Codex checks the exact command hashes of the packaged handlers. Claude Code and Antigravity get narrow command permissions for the two local probes. These scripted timings cannot estimate human setup time, restarts, number of approvals or time to first verified lesson. The separate live trials used existing logins and a prewritten rule. First-time account setup and desktop resume remain unmeasured. The three CLIs used scripted Responses, Messages and Gemini streams respectively. Usage fields sent in those streams are placeholders. Cost and live token use are unavailable.

The [setup replay](hosts.ts) additionally starts with unrelated hooks, a skill and an ignore file. It installs twice more, removes one handler and the skill link, recovers both, then exercises the installed shell commands with a minimal PATH. It expects a single handler per event, a native denial for a draft PR, no authorization or rewritten input on retry and a linked successful result. It removes the integration twice and verifies the unrelated settings, skill and cache exclusion. Existing file permissions survived the full cycle at both 0600 and 0640. The fresh live fixtures checked that new settings defaulted to 0600. No PR is sent anywhere.

| Host | Fresh / upgrade | Handler count | Install and recovery, fresh / upgrade | Hook trace, fresh / upgrade |
| --- | --- | --- | --- | --- |
| Codex | Both passed | 6 | 129 / 148 ms | 540 / 528 ms |
| Claude Code | Both passed | 8 | 132 / 138 ms | 492 / 496 ms |
| Antigravity | Both passed | 5 | 161 / 149 ms | 611 / 575 ms |

Upgrade fixtures start with the prior package's three registrations for Codex and Claude Code. Antigravity starts with partial configuration because it has no previous release. Each timing is a single observation. These six installation scenarios exercise the three configuration formats, with separate [desktop recovery results](desktop.md).

The [first-request comparison](receipts.md) installed all six rules in 126 clean CLI sessions. The revised conditions delivered all seven required instructions on the independent examples and stayed silent on the two negative controls. Two earlier cases still failed. This later comparison used Antigravity CLI 1.6.0, which also passed the scripted hook and interception replays.

The [follow-up](receipt-flat.md) installed a different flat set of six rules. Its 99 first requests included the two earlier failures as regressions and eight new holdout prompts per client. All three clients received the expected guidance in every case. The [native teaching trial](transfer-native.md) also verified that each CLI could teach a convention and receive another host's tracked Markdown without its private cache.

## AC 2.3

The [second live turn in each host](hosts-live.ts) starts from another clean installation. The fixture places a local executable named `gh` in a temporary home. It records its arguments in a local text file. The scripted coding model checks the output of `command -v gh` for the exact temporary path before issuing any proposal. The operation names a loopback repository, with no real Git remote. After proposing a draft, the model must see the hook's denial in its next request before issuing a separate ready call. The expected log is exactly one line, `pr create --repo 127.0.0.1/fixture/repo --head fixture`. The script also checks the local impact database for one intervention and one verified correction.

| CLI | Draft calls executed | Denial reached the model | Ready calls with unchanged arguments | Interventions / corrections | Turn |
| --- | --- | --- | --- | --- | --- |
| Codex | 0 | Yes | 1 | 1 / 1 | 607 ms |
| Claude Code | 0 | Yes | 1 | 1 / 1 | 805 ms |
| Antigravity | 0 | Yes | 1 | 1 / 1 | 863 ms |

An initial path check found a system installation in Codex's login shell and no executable in the other two hosts. The script withheld both proposed actions on all three runs. The final fixture explicitly marks the temporary stub executable and uses a non-login shell for Codex's three fixed commands. A [separate Claude Code run](permission.json) allowed the path check and the draft command but expressly denied the revised ready command. The hook blocked the draft. The client returned a permission error on the revised tool call. Neither command ran. The database recorded one intervention and zero corrections. Interactive GUI approval, real GitHub effects and unscripted agent retries remain unverified. The [setup replay](hosts.ts) separately checks that the hook returns no approval or replacement input on retry.

### Host-specific boundaries and failures

- [Codex hooks](https://developers.openai.com/codex/hooks/) require review after changes. An initial untrusted headless run skipped the configured hooks. The fixture now compares the expected commands and registers only their exact hashes in a temporary home. A synthetic Responses provider without custom tool metadata rejected a direct custom patch. Passing an apply_patch heredoc through unified execution produced a Bash wrapper and a nested patch with only one result. The adapter ignores that wrapper. Codex Bash outputs lacked an exit status, so the adapter checks for one typed completion with matching session, turn and call in a bounded live transcript tail. Missing status stays unknown.
- [Claude Code hooks](https://code.claude.com/docs/en/hooks) reported the failed command through PostToolUseFailure. An early probe used a Write permission pattern that did not authorize the edit. The final fixture grants Edit for the disposable file. Missing results remain unresolved.
- [Antigravity hooks](https://antigravity.google/docs/hooks/) use PreInvocation for guidance, a native pre-tool denial and a continue decision at Stop. Tool hooks cannot inject ordinary additional context. The first isolated run without command permissions stopped at the host's denial. A malformed synthetic stream was rejected during fixture development. The final [Gemini CLI configuration](https://antigravity.google/docs/gemini-api/) uses a local endpoint and dummy key. The CLI supplied no final reply in its Stop envelope. The adapter reads only the final completed visible response from a matching live transcript when the user request and conversation agree. A synthetic private thinking marker stayed out of decision requests. Missing or unfamiliar records leave the final response unavailable. The [desktop App](desktop.md) also had a missing final reply on one of two attempts.

## AC 0.3

The [baseline run](hosts-baseline.ts) used the first prompt in each of the six [scenario families](scenarios.ts), all three CLIs and arms A and B. A seeded shuffle fixed the order. Every run used a fresh checkout and home with the same host settings and hooks disabled. Only B installed the six static instructions in the host's AGENTS.md or CLAUDE.md. The harness intercepted the first model request and checked the prompt and each instruction before returning a scripted final message.

All 36 requests contained the intended prompt. All 18 A requests contained zero evaluated instructions. All 18 B requests contained all six, for 108 of 108 expected receipts. [Saved observations](hosts-baseline.json) include the matching instruction excerpts from the requests, host versions, prompts, seed, setup and turn timings. The trial tests the comparison inputs. The scripted answer provides no behavioral, quality, model cost or comparative latency evidence.

## Reproduce

Use a trusted checkout with the three host binaries on PATH and Bun installed. All model responses come from a local server. The harness removes the disposable projects after each observation.

```sh
bun install --frozen-lockfile
bun run build
bun pm pack
bun evals/session/hosts.ts
bun evals/session/hosts-live.ts
bun evals/session/hosts-live.ts permission
bun evals/session/hosts-baseline.ts
```

See the [CLI onboarding procedure](onboard.md#reproduction) and [desktop steps](desktop.md#reproduction) for the separate real coding sessions. The [Gemini PR trials](authority.md) preserve the original failures, the revised decision prompts and the resulting retry counts.
