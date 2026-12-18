# Incremental matching across active branches

**All 49 pairs of installed hook invocations agreed.** The incremental handlers asked 192 match questions across the three hosts, down from 414 in the full traversals. They skipped 222 questions (53.6%) and still asked all 144 compatibility and 219 verdict questions. These counts measure the work in this scripted scenario. See the [real CLI receipt check](branches-native.md) and the [separate live decision study](branch-report.md).

The [fixture](branches.ts) exercises parts of [AC 2.1, 4.1 and 4.2](../../docs/design.md#proposed-verification-work) identified in the [baseline review](vision-review.md). The [observations](branches.json) include the package SHA-256, Bun version, per-invocation question IDs and a digest of the compared behavior for each host.

| Installed handlers | Paired invocations | Full match questions | Incremental match questions | First hook returning verification guidance |
| --- | ---: | ---: | ---: | --- |
| Codex | 15 | 138 | 64 | Successful edit PostToolUse |
| Claude Code | 15 | 138 | 64 | Successful edit PostToolUse |
| Antigravity | 19 | 138 | 64 | First later PreInvocation with matching lastUserInput |

## Where the work changed

- The request to edit the cart and open a PR activated both `editing` and `publish`. The former reads tool proposals and results. The latter reads prompts alone. The shared leaf declared prompt evidence only and received tool evidence from its parent. The handlers sent it once alongside `first`, `ready` and `notes`.
- An unrelated read proposal refreshed `editing`, `first` and `shared`. Its successful result also refreshed `verify`, which depends on results. Neither event repeated guidance. A successful cart edit closed the editing path, pruned `first`, kept `shared` active through `publish` and introduced only `verify`.
- Antigravity held the new guidance through a foreign checkout and an invocation with mismatched input. The next matching invocation returned it once and the following invocation stayed silent. Across these four invocations, the event count, prompt count and revision stayed unchanged and the decision endpoint received zero requests.
- An uncertain parent scored 0.5 and its child `notes` remained reachable. A rejected parent suppressed all questions for `hidden`. Two matching instructions with an explicit conflict reached neither compatibility nor verdict checks and neither appeared in the output.
- A successful test run earned a pass for `verify`. Each handler denied a draft PR and credited a correction only after the ready retry succeeded. Switching to explanation alone cleared every active leaf through a further read. Reauthorizing restored the four initial instructions. Repeating the prompt produced no further disclosure.

## Reproduction and limits

From the repository root with the built package archive available, run `bun --no-env-file evals/session/branches.ts > evals/session/branches.json`. The fixture installs that archive into six disposable projects and invokes the registered shell commands in 98 separate processes. Host inputs, tool outcomes and loopback decisions are synthetic. The fixture performs no PR, edit or test operation described in the inputs.

After each control invocation the fixture removes only `$.matches` from the private SQLite session state. It compares the two arms at each prefix using hook replies, session state excluding match scores, impact records and all other model question batches. The comparison normalizes the model fingerprint in intervention records because each endpoint uses a different loopback port. Each skipped match must have the same ordered questions and evidence as the preceding full evaluation. Separate expectations check active leaves, question IDs, projected evidence, disclosure timing, feedback detection and denials.
