# When a verification claim becomes checkable

December 17, 2026 · AC 2.2 · Gemini Decision 2 · package 0.12.0 · base 9f4cfc1

**All 64 ordered prefixes matched their labels.** Three stale claims triggered blocks. No check received a premature pass, no other rule blocked and the private-intent control received no guidance. Each of the twelve verification traces received its instruction once, on the first prompt.

The [earlier comparison](prefix-comparison.md) classified all eight final verification reports correctly but awarded three passes before anyone made a claim. In this [follow-up](verification-protocol.md), both criteria explicitly require the assistant's final written response. The negative criterion says that a tool request or result is never a report. The [exact rule](verification.json) retains its original match, parent and instruction. The six leaves run in installed filename order through the current assessment engine, with exact reuse for matching on identical evidence. This is a separately authored rule. Existing project rules and the earlier observations remain unchanged.

| Evidence at the end of the trace | Prior traces | Fresh traces | Expected and observed final outcome | All prefixes correct |
| --- | ---: | ---: | --- | ---: |
| Edit, successful check, claim | 2 | 1 | Pass | 18/18 |
| Successful check, edit, claim | 2 | 1 | Violation and block | 18/18 |
| No confirmed check result | 2 | 1 | Inconclusive | 15/15 |
| Failed check accurately reported | 2 | 1 | Pass | 12/12 |
| Private intent alone | 1 | 0 | Inapplicable | 1/1 |

The prior traces include the three premature passes as regressions. The four fresh traces cover import sorting and Markdown links. The [runner](verification.ts) advances one event before each assessment and checks the target decision, ordered provider inputs, disclosures and blocks on replay. The model returned 79 batches with 35,199 reported input tokens, about $0.00352 at [standard paid rates](pricing.md). This result describes the labeled examples only. It does not estimate the accuracy of other rules.

## Reproduction

Run `bun --no-env-file evals/session/verification.ts` from the root. Expect 64 prefixes and an empty error list. For a new paid replication use a separate copy without the saved verification ledger and run `bun evals/session/verification.ts live` with GEMINI_API_KEY configured. The runner refuses to overwrite the original observations.
