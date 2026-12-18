# Learning from first messages

[Installed prompt hook](installed.ts) · [Protocol](files-protocol.md) · [Paired inputs](files-holdout.json) · [Before](installed-files.json) · [After](installed-files-checked.json)

A request to make a product display a particular report is observable in code. That alone does not establish that other files should follow a convention. The packaged hook can independently invite review of an agent practice and a file rule. Both channels matter when measuring unwanted guidance.

When no recent conversation, active file policies or pending file proposals are available, the detector asks for affirmative evidence of a file convention before suggesting a new file draft or a candidate without a concrete local preference. A strong code objection or objection to a behavior-switch flag keeps the earlier path. The session detector separately checks whether the developer owes a specific report. Neither decision activates a rule.

| Claude prompt hook, synthetic sessions | Previous file detector | Revised file detector |
| --- | ---: | ---: |
| Explicit file conventions receiving file guidance | 14/14 | 14/14 |
| Product features receiving file guidance | 3/14 | 0/14 |
| Features with developer handoffs receiving file guidance | 1/14 | 0/14 |
| Developer handoffs receiving session invitations | 5/14 | 5/14 |
| Earlier reporting study, file guidance on 48 prompts | 4/48 | 0/48 |
| Earlier reporting study, session invitations | 13/16 | 13/16 |
| Earlier reporting study, session invitations on controls | 0/32 | 0/32 |

All 42 independent prompts and 48 development prompts ran through the registered Claude Code prompt hook in a temporary package installation without learned rules. First-message sessions do not share review sources. The harness preserves counts and hashes, never the one-use handles. These are synthetic host messages with real Gemini Decision 2 decisions, distinct from the native Claude conversations. The [development inputs](reporting-holdout.json) first measured reporting on the full candidate hierarchy. Its existing instructions can suppress invitations at novelty. This explains why the fresh checkout is a different comparison.

The detector substituted the scope question on 18 prospective drafts in the 42-prompt comparison. Total use went from 136 requests and 100,024 input tokens to 136 and 100,222. Fourteen families cannot establish a general error rate. Across the [48 earlier messages](installed-checked.json), the request count went from 124 to 125 and tokens from 105,150 to 105,445. The first run paused at a withdrawal when the scorer unexpectedly found file guidance. The revised scorer records both channels and preserves identical earlier decisions. All final runs match the recordings, comparing the multiset of concurrent request hashes within each session.

## Independent correction check

The 42-prompt comparison never exercised an inactive file candidate. A reviewer prepared [12 local corrections](local.json), including six implicit objections. The original positive-evidence question lost 11/12 because a correction can be concrete without stating a universal convention. We narrowed the scope of the additional check. All 12 now reach review, seven as candidates and five as drafts. None were activated. These 12 are development cases. All 90 earlier installed outcomes reproduced unchanged with the narrowed check. The [existing detector study](../../../learning/detection.ts) also returned [39/39 expected actions](engineering-results.json) from Gemini Decision 2.

The [first file manifest](files.sha256) and original local-correction comparison are preserved at `2009123`. The primary file results predate the correction refinement. The two file checks on the final build use the same labels and earlier [provider recordings](installed-files-scores.json). The package before the file change is at `e645792`. To compare that package, build and pack its sources separately and run the installed runner against that archive with the final positional study selector omitted.
