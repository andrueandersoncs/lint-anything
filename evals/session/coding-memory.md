# Learning from single corrections

December 17, 2026 · AC 3.5 · Bun 1.4.4 · package 0.12.0 · working tree based on 9f4cfc1

**None of the four attempted lessons activated after one correction.** Both the empty and post-learning arms therefore ran with empty memory. All 48 student answers contained the requested fact. None of the 32 relevant answers used the required label. No near miss received an instruction. This experiment exposed a learning limitation and cannot establish transfer. A [separate corroboration cohort](coding-cross.md) tested repeated feedback in two real terminal clients.

| Convention | Hook recommendation | Verified activation |
|---|---|---|
| Start license answers with LICENCE and the ID | Direct verification | Rejected at the draft scope check |
| Start release-date answers with SHIPS and an ISO date | Candidate | Inactive |
| Start default-branch answers with PRIMARY and the name | Candidate | Inactive |
| Start module ownership answers with OWNER and the team | Candidate | Inactive |

[The plan](coding-memory-plan.ts) froze four synthetic corrections, two fresh variants and one near miss per convention before scoring. [Claude Sonnet 5.5 generated each draft](coding-memory-authors.json) from its correction alone, including support and held-out pairs, a waiver and a near miss. The runner placed each lesson in a fresh temporary project, invoked the packaged prompt hook with `gemini-decision-2` and honored the direct-verification gate. A candidate requires independent corroboration, outside this single-correction protocol. The sole direct proposal passed recording and failed scope verification before example replay. [All attempted promotions](coding-memory-promotions.json) are preserved, including rejected ones.

Each prompt ran once per arm with `claude-haiku-5-5` and `claude-sonnet-5-5` in restricted Claude Code 2.1.347. All 24 [empty](coding-memory-empty.json) and 24 [post-learning](coding-memory-learned.json) receipts were valid. In each arm 16/16 relevant answers would have required a correction under the exact label criterion and 0/8 near misses received a false disclosure. No human was asked to correct a response. The measured change in compliant first answers was zero points, with a degenerate 95% paired family interval of zero to zero because no rule activated in any family. This supplies no evidence about performance after a successful promotion.

The coding client reported approximately USD 0.0380 for the authors and USD 0.0842 for both student waves together. Actual subscription charges and Gemini cost are unavailable. The short formatting preferences do not represent arbitrary repository conventions. See the [protocol](coding-memory-protocol.md) for scope and the [multi-arm pilot](coding.md) for a separate study with hand-authored instructions.

Run `bun evals/session/coding-memory-report.ts` to reconstruct the [summary](coding-memory-summary.json) offline. For a new paid run, use a clean disposable checkout with no prior coding-memory observation JSON. Run `bun run build`, authenticate Claude Code and run `bun evals/session/coding-memory.ts`. Then run `bun evals/session/coding-memory-live.ts` with Gemini Decision 2 access through `GEMINI_API_KEY`. The latter runs packaged learning helpers in isolated projects. The clients see only public synthetic tasks and screened rule content.

## Diagnostic replay

The [separate diagnostic](coding-memory-diagnostic.json) replayed the detector and two scope gates with Gemini Decision 2 after the pilot. These scores explain the observed decisions on replay. They are separate from the original hook invocations and do not revise their outcomes.

| Lesson | Observable feedback | Exclusion | Standing instruction | Draft overreach | Lost exception |
|---|---:|---:|---:|---:|---:|
| License | .956 | .052 | .931 | .699 | .842 |
| Release | .920 | .104 | .619 | .200 | .072 |
| Branch | .941 | .063 | .650 | .081 | .050 |
| Owner | .970 | .051 | .795 | .724 | .238 |

The detector requires feedback at least .8 and exclusion at most .2. All four cleared those bounds. Direct verification also requires a standing-instruction score of at least .8. Three fell short, including the owner example at .795. The license proposal cleared direct recognition. Its review compared the entire rule to the author's scope summary. That summary specifies where the label goes but omits the spelling and short identifier. The draft received scores above the .5 rejection boundary for both overreach and lost exception. The review scores for the three candidates are diagnostic only. Their original runs ended before review.

The [runner](coding-diagnose.ts) preserves four probabilities in each group. Signal columns are feedback, exclusion, standing scope and repeated correction. For both record and review the columns are agreement, overreach, temporary scope and lost exception. Recording compares the paraphrase against the original correction. Review compares the draft against the recorded scope. Reproduce separately with the Gemini key available using `bun evals/session/coding-diagnose.ts` in a disposable checkout with the author records but no previous diagnostic.

During diagnostic harness development, three aborted instrumentation attempts initialized Effect configuration before changing the endpoint. The default Clef provider may have received up to nine requests containing only synthetic license data. These runs were discarded. The corrected runner isolates the child environment and records all twelve diagnostic requests through an explicit Gemini Decision 2 adapter. The scored pilots used explicit model targets or isolated subprocesses from the outset.
