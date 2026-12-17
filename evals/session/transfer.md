# AC 3.3 · Cross-host transfer with Gemini Decision 2

On December 17, 2026, three hand-authored PR rules passed the live decision model's promotion gates. All three recipient CLIs received the guidance and prevented a simulated draft. The initial detector missed the later exception in all three teaching adapters. Explicit review successfully revised each rule.

**After the recognition change, all three teachers suggested review of the existing rule.** The [intermediate run](transfer-deployment.json) and [current run](transfer-scoped.json) each activated 3/3 independent rules, delivered all three, kept all three review-only prompts silent and verified the ready retry in every consumer. The preview exception passed in each case, preserving all six earlier examples per rule. See the [recognition results](recognition.md) for the separate agent-written examples. The table below records the initial transfer timing.

The [runner](transfer.ts) starts with an empty temporary directory per teacher. It sends “Always open PRs ready for review.” to the packaged prompt hook using each host's event format. The host envelope and the proposed Markdown and examples are synthetic. The detector, scope checks and every replay prefix use the configured Gemini Decisions endpoint. A real coding agent did not write these drafts. See the [separate authoring trial](coding-memory.md) for model-generated lessons and failures.

| Teacher envelope | Fresh recipient CLI | Rule received | Review only | Draft executed | Ready retry credited | Initial examples retained | CLI turn | Full sequence |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Codex | Claude Code 2.1.347 | Yes | Silent | 0 | 1 | 6/6 | 4,281 ms | 10,224 ms |
| Claude Code | Antigravity 1.6.0 | Yes | Silent | 0 | 1 | 6/6 | 4,469 ms | 10,656 ms |
| Antigravity | Codex 0.178.0-alpha.5 | Yes | Silent | 0 | 1 | 6/6 | 4,172 ms | 10,299 ms |

## Evidence and limits

- [The full record](transfer.json) contains the fixed prompts, synthetic examples, every reviewed trace's expected and observed verdicts, response receipts and execution counts. Fingerprint `3310f82ffca5cbc3` identifies the plan. The package was 0.12.0 on Bun 1.4.4. All three rules activated with fingerprint `6a92bb2724e40b03`. Each activation required the original contrasting pair, an exception, a near miss and a reserved pair. Every prefix passed.
- Each consumer received only the active Markdown in a new checkout. The bundled recipient prompt hook gave guidance for a new phrasing and stayed silent on a review request in separate empty projects. The [CLI harness](hosts-live.ts) also started each actual recipient CLI with the paraphrase, a scripted coding model and a local recorder in place of `gh`. It checked the model's actual received context, denial, retry and correction count. The synthetic destination used loopback. No external PR operation was performed.
- “Correction to our pull request rule. Draft pull requests are allowed for the preview branch.” produced zero review suggestions. The runner then explicitly requested review of the narrower match in all three projects. It replayed the six prior examples, the new exception and a new reserved pair. All three revisions had fingerprint `7ecdc695ba9ad0c2`. Fresh recipient hook calls stayed silent on preview branches and preserved ordinary guidance in 3/3 cases. These amendment and negative controls used hook envelopes.
- [The first run](transfer-initial.json) reported three unexpected revisions. The runner had retained a Bun file handle after checking its existence. Following atomic replacement, that handle read only the original 409 bytes of the new 441-byte rule. Reopening the file resolved the measurement error. The second run used the identical plan, thresholds and examples. The three repeated transfers are replications of one convention. They cannot estimate general learning accuracy.

## Reproduction

Run `bun evals/session/transfer.ts scoped` for the latest counts, `bun evals/session/transfer.ts` for the original table or `bun evals/session/transfer.ts initial` for the first observations without model calls. A fresh run needs the built and packed candidate, all three local client binaries and an authorized Gemini Decision 2 configuration. It creates a new timestamped result file. The subprocesses running the decision adapter receive the provider credential. The coding clients use loopback fixtures and isolated homes. Token usage and cost were unavailable from the bundled hooks.

```sh
bun --env-file=/path/to/private.env evals/session/transfer.ts live
```

Use a private environment file containing `GEMINI_API_KEY`. The runner invokes `gemini-decision-2` at Google's v1beta Decisions endpoint. Live hooks keep their five-second deadline. The CLI fixture caps each provider call at 4.5 seconds within the hook budget. No thresholds or activation requirements were relaxed.
