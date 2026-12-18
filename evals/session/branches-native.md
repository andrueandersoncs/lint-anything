# Guidance after a real local edit

**All three CLI clients included the new instruction exactly once in the first coding request after a successful edit.** It was absent before the edit. Two further requests kept one copy in the cumulative conversation. The earlier prompt instruction appeared once in each request.

| Client | Actual edit tool | Before edit | After edit | After pwd | After missing file lookup |
| --- | --- | ---: | ---: | ---: | ---: |
| Codex CLI 0.178.0-alpha.5 | apply_patch | 0 | 1 | 1 | 1 |
| Claude Code 2.1.347 | Write | 0 | 1 | 1 | 1 |
| Antigravity CLI 1.6.0 | write_file | 0 | 1 | 1 | 1 |

The table counts exact occurrences of “Report the verification outcome for the saved probe.” in each coding request. The [observations](branches-native.json) also record the number of occurrences of “Keep the probe inside this checkout.”, the earlier instruction. A retained copy in history counts as one occurrence in that request. Each installed handler recorded a single disclosure for each rule, and the feedback question ran once per client.

## What the fixture checks

The [fixture](branches-native.ts) uses the [local CLI harness](hosts-live.ts) with the packed project in isolated Git checkouts. The real clients ran their registered hooks and tools. Both coding and decision responses were scripted on loopback. The coding responses asked each client to write `hello` to `probe.txt`, run `pwd`, look for a missing file and finish. The fixture verified the file contents and required a successful normalized edit result before activating the instruction.

The prompt branch selected the early instruction. The late rule declared prompt evidence and inherited result evidence from its second parent. Each first request followed four match questions. Each subsequent request followed two, for the result-dependent parent and shared child. Only these two saw the edit result. Antigravity's next PreInvocation delivered the new instruction before the next coding request.

The harness counts exact text in string fields of Responses input and instructions, Messages messages and system context, and Gemini contents and system instructions. The fixture covers [AC 2.1](../../docs/design.md#phase-2) for these three local CLI versions. [The installed hook comparison](branches.md) separately exercises mismatched and repeated Antigravity invocations. The [desktop follow-up](desktop-late.md) checks a real coding agent’s file contents and visible reply with two different random codes.

With all three binaries on PATH and the built package archive in the project root, run `bun --no-env-file evals/session/branches-native.ts > evals/session/branches-native.json`. The observations include the archive SHA-256 and client versions.
