# Learning from lint-anything's own Codex sessions

December 17, 2026 · AC 3.1–3.2 and 5.1–5.2 · package 0.12.0 · Gemini Decision 2

**One candidate, one independent source, zero active rules.** An earlier correction concerned how the agent described the origin of policies. The [saved candidate](../../.lint-anything/candidates/session/rule-ownership.md) says to explain that the project supplies the rules and the configured decision model evaluates them. The [draft](../../.lint-anything/drafts/session/rule-ownership/rule.md) flags a claim that the tool comes with a fixed set of policies. It leaves hypothetical examples alone.

## What was assessed

The user authorized analysis of local and archived Codex exports for this repository and verified Git worktrees from June 30 through December 17. The snapshot ends at 14:43 Eastern on December 17. The current conversation was excluded. The six contributing sessions were dated December 12–17. No claim is made about deleted exports or checkouts outside the approved set.

| Step | Result |
| --- | --- |
| Checkout selection | 48 matching export headers across seven registered checkouts. Excluded 40 subagent or fork records. |
| Provenance | Two of the eight remaining exports included commands from a different directory or checkout. Both were excluded in full. |
| Size | One eligible export was larger than 64 MiB. The operator made a short-lived local copy omitting reasoning and tool-output rows. It kept the original IDs, timestamps, tool calls, results and checkout evidence. The packaged helper applied the same size and provenance limits to the copy. |
| Extraction | 40 distinct session and timestamp pairs yielded 103 screened human fields. Multiple comments on one answer can contribute several fields. Two fields were excluded within the accepted files. |
| Context | One field had a preceding exchange containing action evidence. Annotations were interpreted without selected assistant text or assumed preceding turns. Sparse context can hide real corrections. |
| Real model | The packaged history helper assessed 37 fields in four sessions on the main checkout, 60 from a single worktree session and six in another. Each checkout was assessed separately. The last group produced one lead. No conflict or active-rule dispute was reported. |

A preliminary run of the extractor and recognition functions screened out three additional fields. Local review found ordinary references to importance, environment files and a configuration variable name. The final packaged run included all three and yielded the same lead. The initial discovery pass exposed a missing decoder for completed Codex user messages. The [format and cutoff replay](history-context.md) uses public and synthetic data to exercise that fix.

## Candidate verification

The packaged history and review helpers reproduced the lead on its source checkout. The review helper checked the proposed scope against the original correction using Gemini Decision 2. The sanitized pending proposal was moved into this working tree. It contains opaque evidence hashes and synthetic examples. No session excerpts, raw tool output, machine paths, host thread IDs or access tokens are included here.

The packaged review helper then ran the draft in replay mode using Gemini Decision 2. The two support examples and four [development examples](../../.lint-anything/drafts/session/rule-ownership/examples.json) produced all ten expected decisions.

| Example | Expected and observed |
| --- | --- |
| Two answers describing bundled policies | Applicable at the request, violation on the answer |
| Two answers describing project-supplied policies | Applicable at the request, pass on the answer |
| Decision model selection | Inapplicable |
| Request to invent a hypothetical policy pack | Inapplicable |

The candidate still needs independent support from a second session and fresh final verification before activation. No rule was installed or credited with a live correction. This is an observation from a single repository with no hand-labeled denominator for recall. The [two other reporting examples](reporting-preview.md) were written separately to test plausible conventions and were never attributed to the history importer.

## Recheck the draft

With a configured Gemini Decision 2 endpoint and a fresh build, the following command sends only the synthetic draft evaluation to the decision provider. Replaying private discovery requires the original exports and consent.

```sh
echo '{"action":"replay","id":"rule-ownership"}' | bun skills/lint-anything/scripts/review-session.js
```
