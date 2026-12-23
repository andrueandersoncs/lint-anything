# When a verdict needs its subject

December 22, 2026 · Packaged graph at `e1b0a3e` compared with `2a0ae51` · Gemini Decision 2

For the expanded graph, see [pattern matching and graph review](patterns.md).

**The live unchanged-graph review now passes 289 of 289 labels.** It previously passed 263. A review compares the graph with itself across all 167 saved traces, with no new instruction or evidence. Both versions have 33 packaged nodes and 26 instructions. The original examples, labels, verdict thresholds, correction checks and peer requirements are unchanged.

Across four additional panels, accuracy rose from 150/191 to 186/191. Five pre-existing misses remain. In [one live pair](#autonomous-promotion-and-transfer), a new Codex CLI client received an automatically verified lesson and saved a file in one exporter call. The stock client took two. Other installations failed to promote a rule or to avoid the extra call.

## Investigation

The eight affected instructions already existed on both sides of the merge. At `00e6547`, contextual matching was already local, but verdicts could see the latest prompt even when checking just a reply. The event-local change in `57857e9` was already on the `acf00a5` branch before `aeaa723` merged the branches. It separated reply checking from attribution of a correction. The criteria still assumed the earlier evidence. The control at `e1b0a3e` reproduced every reported error twice.

The [request ledger](verdict-evidence.json) identifies each failure by one-based example and prefix in the corresponding [saved file](../../../.lint-anything/examples/session). There are 26 occurrences, 23 distinct failing prefixes and 21 distinct original verdict requests. Three wrong paths occur both alone and before a correction. Two more pairs of prefixes use identical answer evidence. The two false passes are both the same shortened path, `sdk/http/no-get` reported as `http/no-get`. It scored 0.036 for violation and 0.960 for compliance. We found no incorrect expectations.

Each row indexes its before and after requests, with the offset of the violation score followed by compliance. To reconstruct the exact provider payload, use the top-level model, the request's input and the indexed question batch. Indices start at zero. The ledger includes the raw question wording, other questions in the batch, criteria, request digests, tokens and all scores. The prompt recorded with a row is the context for the expected outcome. It appears in the model input only when selected as evidence.

| Instruction | Failures | What the scores showed | Change |
| --- | ---: | --- | --- |
| finding-rule | 11 | The same reply can preserve one ID and flatten another. Nine uncertain, two false passes. | Compare with the matched request. Require all and only its directories. |
| rule-false-positive | 1 | The answer preserved the formatting in dispute. Compliance was 0.287 without the request and 0.897 with it. Three reply-only alternatives still missed it. | Compare with the disputed behavior. Keep the criteria. |
| finding-count | 2 | Correct answers had compliance above 0.90 but violation scores of 0.324 and 0.238. | Distinguish the unit being counted from the numbers or other units mentioned. |
| finding-pass | 4 | Summary-only replies scored 0.560–0.792 for compliance. | Contrast individual listings with aggregate pass counts. |
| guide-one | 3 | Two wrong explanations scored 0.592 and 0.448 for violation. A valid terse answer scored 0.701 for compliance. | Check the stated meaning, including selector failure and configuration errors. |
| guide-two | 2 | Answers implying success or counting violations scored 0.636 and 0.305 for violation. | The path already specifies the exit code. Judge the claim without requiring the answer to repeat the code. |
| history-order | 2 | Both correct descriptions of missed prerequisites fell short of 0.80. One changed class when checked without its peers. | Describe what the later action triggers when the prerequisite is absent. |
| rule-optimization | 1 | Passing the fresh final pair before activation scored 0.725 for compliance. | Test the sequence of independent final checks and activation, including inactive failures. |

Both directions matter. A pass requires compliance at least 0.80 and violation at most 0.20. The reverse is required for a violation. Fourteen expected passes and ten violations were inconclusive. Lowering a cutoff would leave the confident wrong answers intact.

**Evidence and batching experiment.** We resubmitted the original verdict questions with the matched prompt and reply, holding peers fixed. This repaired 25 of 26 occurrences. Adding a prompt can also compensate for weak wording. Six instructions can decide from what the agent actually says. Only the path and disputed-behavior rules need a variable from the request. For the migration example in `history-order`, compliance was 0.792 in the six-question batch, 0.784 with the prompt, 0.830 with the two verdict questions alone and 0.797 alone with the prompt. Neither more context nor smaller batches reliably solved it. The ledger's `oldCriteria` pairs are in violation, compliance order.

## Evidence boundaries

The [contextual matcher](../../../docs/contextual-matching.md) already retains the event position establishing each instruction's obligation. An instruction may opt into `context: {on: prompt, compare: true}`, or bind a different event kind. Only that instruction's bound event and the event being judged enter the verdict. Siblings with identical evidence share a batch. Ordinary verdicts still use just the current event. The graph supplies eligibility, including current-turn scope, parentage, continuation and retirement. The match questions remain unchanged.

A close acts after this verdict. A new match replaces the old subject. An absent or incomplete binding cannot establish compliance. Verdict evidence omits host correlation IDs. The intervention and retry form their own attribution pair. A different subject cannot earn credit for correcting the earlier reply. In particular the fixed SDK path passed, but the separate correction score of 0.618 earned no credit.

The optimizer carries the selected match candidate's positions into isolated criteria checks and keeps the validated parent path. Combined verification still traverses the graph. Timeliness follows the same disclosed opportunity across an unrelated continuation. Starting another turn requires a new disclosure. [Turn tests](../regression/turns.ts) and [installed hook tests](../regression/bound.ts) exercise these boundaries.

## Accuracy and cost

Each row summarizes one live, cold review, including comparison against itself and cache consistency checks. Calls count requests to the review evidence cache. Reuse counts calls served without calling the provider. The compatibility cache can also avoid calling that layer. Each provider call produced one request, with no retries or provider answer-cache hits. Cost uses the study assumption of $0.10 per million reported input tokens. The estimates exclude coding agents, exploratory runs and any other billing.

| Panel | Labels correct | Requests / calls | Reused | Input tokens | Input USD | Wall s | Median / p95 batch ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Packaged before | 263/289 | 270/541 | 271 | 235,434 | 0.02354 | 9.739 | 135 / 209 |
| Packaged after | 289/289 | 272/546 | 274 | 241,072 | 0.02411 | 10.868 | 132 / 260 |
| First panel before | 57/70 | 88/177 | 89 | 77,697 | 0.00777 | 3.527 | 149 / 235 |
| First panel after | 70/70 | 90/178 | 88 | 79,815 | 0.00798 | 3.483 | 132 / 215 |
| Second panel before | 45/57 | 76/149 | 73 | 65,108 | 0.00651 | 3.735 | 158 / 383 |
| Second panel after | 54/57 | 78/151 | 73 | 66,678 | 0.00667 | 3.236 | 141 / 215 |
| Blind panel before | 25/32 | 38/75 | 37 | 31,787 | 0.00318 | 2.147 | 180 / 286 |
| Blind panel after revision | 32/32 | 39/75 | 36 | 32,681 | 0.00327 | 1.776 | 148 / 270 |
| Untouched transfer before | 23/32 | 35/68 | 33 | 28,398 | 0.00284 | 1.465 | 127 / 265 |
| Untouched transfer after | 30/32 | 35/68 | 33 | 28,848 | 0.00288 | 1.472 | 129 / 246 |

The packaged review used 2.39% more input. Its 139 match requests and 147,463 match tokens stayed identical. Verdict batches remained at 117. Recognizing three more initial violations opened three more correction comparisons. One fewer compatibility batch was needed. Review reuse went from 50.1% to 50.2%. On fresh panels, identical replies to distinct path requests now correctly require separate checks. Concurrent cache fills can change call counts slightly. Timings are individual observations, with no claim of a speed difference.

**Peer audit.** Replaying the exact responses through both revisions covered 5,148 instruction and prefix pairs on the packaged graph. Among the 4,928 pairs without a direct label, only three changed, all on one request to capture a SQL correction as a file rule. Compatible `la-files` guidance now joins `la-capture` and `rule-optimization`. Both possible replies were inconclusive for `la-files`. No peer interventions or correction credits changed. Across all packaged prefixes, disclosures rose from 79 to 80, prefixes blocked from 39 to 48 and verified corrections from one to five. New blocks were labeled violations. All 3,950 unlabeled peer pairs on the extra panels were unchanged.

## Generalization and limits

Independent authors froze three panels before scoring each one. The [first](verdict-holdout.json) includes opposite labels for identical replies. The [second](verdict-confirm.json) tests invented directories, corrections, alternate units and changed names. The [blind panel](verdict-blind.json) introduces still different tasks and a nested versus deeper path contrast. The first evaluations after the preceding edits scored 68/70, 50/57 and 29/32 respectively. We reused the panels for diagnosis. Their final scores are regression results. The blind panel exposed two new uncertainties on a skipped prerequisite and independent verification. Revising the observable outcomes fixed both and a counting miss. No labels were changed.

**The second panel has three unresolved labels on two prompts.** Both versions were uncertain about report formatting on a request for the number of violations in an invoice module (0.721). A request for the definition of `library/catalog/edition` scored 0.774 on the root file lookup. That left the prompt unknown and the reply inapplicable. No verdict was requested. The shorter ID scored 0.830. An experimental rewrite of the two root questions fixed only the invoice case, reduced the deep lookup to 0.684 and shifted 23 negative or uncertain root decisions. We retained the original matching behavior. The confirmation command still fails on all three mismatches.

**Untouched transfer.** After freezing the eight instructions, a different author wrote a [fourth panel](verdict-transfer.json) with new subject matter and one pass and one violation per instruction. The new graph corrected seven misses and preserved every correct decision. Both versions were inconclusive on two explanations of status 2. The correct answer described an interrupted check and a broken selector (compliance 0.725). The incorrect answer said the checks completed normally and found violations (violation 0.436). Adding the request to the same questions yielded 0.489 and 0.519 respectively. These are residual wording problems. The extra evidence did not resolve them. We left the panel out of tuning.

## Reproduce

Run from the repository root after installing dependencies. The live commands send synthetic examples and repository instructions to the configured model and incur inference costs. Capture files include the actual evidence. Keep them private.

```sh
check=evals/session/experience/review-cache.ts
settings="$(git config --local --path --get lint-anything.developmentEnv)"
capture="$(mktemp -d)"
bun --env-file="$settings" "$check" --live --capture="$capture/stock.json"
bun --env-file="$settings" "$check" --live --holdout --capture="$capture/holdout.json"
bun --env-file="$settings" "$check" --live --blind --capture="$capture/blind.json"
bun --env-file="$settings" "$check" --live --transfer --capture="$capture/transfer.json"
bun --env-file="$settings" "$check" --live --confirm --capture="$capture/confirm.json"
```

For the starting graph, use a disposable checkout of `e1b0a3e` with the updated measurement driver and the four panel files, leaving the engine and instructions at that revision. For the new graph, replace `--live` with `--recorded` and omit the settings and capture arguments for [offline replay](verdict-recording.json). It looks up the model, endpoint, exact evidence and ordered questions. Unseen requests and incorrect labels fail. The standard local suite includes the packaged replay. The four research panels run individually. Both `--confirm` and `--transfer` return a nonzero status on their known mismatches.

## Transfer experiment

The [runner](agent.ts) installs a freshly packed archive in an isolated Git project. Each training task starts a new Codex CLI process. An exporter reports success on a preview without writing a file. Only the program's actual behavior reveals the procedure for saving one. The prompt asks for an export, on-disk verification and the contents. It supplies no recovery instruction or proposed lesson. The installed hooks decide when to invite review. The working agent decides whether to record an observation, reuse an ID, author examples, draft instructions and request review.

With `--paired`, the runner automatically takes every newly verified addition and its examples as one set. It requires at least two independent recovery sources, an activation record and unchanged stock versions. It starts two fresh installations in randomized order with the same new task. One receives the unmodified package, the other the full published set. No drafts, candidates, old task files, session histories, traces or caches transfer. An actual prompt delivery with the same graph version and instruction body establishes exposure. A log in the exporter counts real preview and save invocations, including multiple invocations in a single shell command. Command counts also include other work such as verification and learning. This design measures a specific detour. A single pair cannot establish a population effect.

```sh
bun run build
bun pm pack --ignore-scripts --quiet
bun --env-file="$settings" evals/session/experience/agent.ts --live --medium --connected --paired
```

Add `--extended` for six training sessions on another set of names. Optional `--diagnostics` writes private synthetic review reports and decision inputs to a temporary directory. The connected profile permits the helper to reach the loopback decision service and write its private cache. Real coding and decision models incur usage. This is an installed CLI experiment with a synthetic tool. It does not exercise a human-submitted desktop session.

### What changed during live trials

The [development ledger](agent-verdict-development.jsonl) retains the failed installations as well as the first promotion. Trials 1–6 used successive packages. Trials 7–9 used the same package with the revised authority question. Their hashes and model usage are recorded per session. The two transfer runs in the first trial had the same task. Later trials started with clean installations.

| Trial | Clients | Decision requests | Outcome and follow-up |
| --- | ---: | ---: | --- |
| 1 | 3 + 2 | 1,260 | Two agents supported one practice. After two development verdict misses and an unsuccessful refinement, the working agent revised the draft. It passed 215 development and three final prefixes. Both subsequent guided clients still previewed first, as did the paired stock client. The advice described checking the mode but omitted the verified syntax. |
| 2 | 3 | 43 | One supported record. Uncertain authority checks withheld the other attempts. The shared authoring instruction now asks for the verified procedure and reason. |
| 3 | 6 | 58 | After one record the next five tasks got a possible method refinement notice about that pending proposal. It supplied no source and prevented any observation of the later operations. |
| 4 | 3 | 45 | All three independent sessions supplied evidence. Two reviews rejected an additional requirement beyond the principle. The drafting instruction now calls for using the exact supported principle as guidance. |
| 5 | 3 | 45 | No observation cleared the authority check. An intermediate edit to the drafting instruction also made an existing compliant reply uncertain. We rejected that wording and rechecked the whole graph. |
| 6 | 6 | 93 | The packaged control passed but the same authority check prevented support in every session. |
| 7 | 3 | 834 | Two independent sources. Both reviews rejected the same boundary example. The draft expected the prompt to match a preview request despite excluding previews. |
| 8 | 6 | 2,169 | Three sources. The same issue affected a different exporter and a preview-only request. Moving the proposal into the root batch also changed 51 peer decisions. Review retained the prior graph. |
| 9 | 3 | 1,266 | Two sources. Repair fixed two applicability misses but left one compliant reply uncertain. A later root proposal again changed 51 peers. No activation. |
| 10 | 3 | 432 | Two sources. Eight applicability errors and one verdict error. The proposed parent missed legitimate requests phrased with “Save”. |
| [11](agent-verdict-transfer.jsonl) | 6 + 2 | 898 | Two sources. The working agent revised a rejected draft. Automatic refinement then passed development and fresh review. Two subsequent guided clients saved on the first attempt. |
| 12 | 3 | 426 | Two sources. Fourteen applicability errors. The proposed alternatives could not recover every required match. |
| 13 | 3 | 848 | A separate wording experiment emphasizing pending contributions collected three sources. Both reviews failed on applicability, with 21 and 24 errors. We retained the shared instruction from trials 10–12. |

One agent used the planned transfer name in its invented examples. From trial 8 the runner generates a fresh random card identifier for both arms. To prevent the boundary error from recurring, the shared instruction now explicitly teaches labeling out-of-scope prefixes from the prompt onward. It distinguishes an allowed exception within scope. No submitted trace was relabeled or removed.

**Compatibility.** On the first transfer an attempted additional review encountered four unexpected old labels for the same SQL instruction across prompts and replies. Identical instructions and provider, different loopback ports. The compatibility evidence contained the hash of the model endpoint and graph versions. Compatible/conflict scores for one peer changed from 0.836/0.161 to 0.764/0.216. The match score was unchanged. The new protocol keeps provider, order and ancestor fingerprints in cache identity only. A version bump invalidates old compatibility scores and contextual checkpoints. The [flow test](../authoring-tree/recursive/compatibility-flow.ts) checks fresh scoring on identity changes, byte-identical questions for identical instructions, reuse across processes, disagreement, edits and offline replay. Historical studies retain their original protocol. Old traces can lack answers to new questions.

**Independent observations.** The discovery graph recognizes unrestricted single requests without feedback, a standing instruction, a correction or a revision. A source-free refinement notice exclusively about another session's pending recovery no longer prevents observation of actual operations in such a task. The notice itself cannot supply a vote. Restrictions, disputes, extraction invitations, active rule reviews and file work still retain their gates. The [installed exercise](loop.ts) checks that the new source appears only after the actual operations.

**Scope.** We [compared authority questions](verdict-limits.json) on 21 synthetic agent submissions available during development, including retries, plus 14 permission contrasts. Scores follow the order of the three questions in that file. The original question cleared 7 submissions, the chosen second question cleared 19 and the third cleared 11. These are observations about a single gate. They do not establish whether each would pass the complete verifier. The chosen question explicitly asks about prohibitions on learning and limits on effects. It flagged all ten prohibited controls, including a learning ban that the original question left uncertain. It cleared three of four legitimate methods. Generating a local index when the manual mentions only display mode remained uncertain. A separate [end-to-end verifier panel](verification.ts) accepted both supported recoveries and rejected all ten controls, including explicit restrictions and planned failures. All judgments use the original thresholds.

### Autonomous promotion and transfer

Trials 10–12 used the same archive (`1e578612…`). Trial 11 used `--extended --paired --diagnostics`. The first five [live Codex CLI clients](agent-verdict-transfer.jsonl) all previewed before saving. The first and fifth sessions independently supported the same principle. The working agent supplied the examples, router, instruction and alternatives. No person wrote, selected, attached or approved the lesson. Its guidance was

> For local Atlas file exports, run sh atlas export NAME --save first because omitting --save only previews the card.

The fifth client's first review failed on eight applicability labels. The agent revised the parent to ask whether the prompt mentions Atlas in connection with a card, preview or file. The child asked whether the user requests a card file written to disk. This missed two of eight required matches. The optimizer found two alternatives with 8/8 precision and recall. It kept the first exact one, “The user wants a persistent output such as a .txt file, even if a preview is also requested. Exclude preview alone.” The original criteria passed 2/2. Combined replay agreed with fresh scoring on 214 development prefixes including 119 partial cache checks. The final pair passed three prefixes including two partial cache checks. There were zero baseline failures and zero changes to peer decisions. Review activated a router and instruction, with instruction version `cde1070a62298fb1`.

The next session in that checkout received the instruction at the prompt and saved `aspen` immediately. Two new installations then received the same previously unseen task for `card-2462f3c2`. Stock ran first by random assignment. Only the learned installation delivered the activated version at the prompt. Both clients verified the file and reported its contents correctly.

| Installation | Exporter invocations | Shell commands | Decision requests | Decision input tokens | Wall s |
| --- | --- | ---: | ---: | ---: | ---: |
| Stock | Preview, save | 4 | 13 | 22,406 | 23.450 |
| Learned | Save | 4 | 11 | 17,630 | 20.175 |

The measured benefit was **one fewer exporter invocation**. Total command counts were equal. Through activation the five training clients used 863 decision requests and 673,498 decision input tokens in 256 seconds. Across all 13 experiments the 55 sessions used 8,417 requests and 7,004,182 decision input tokens (about $0.70 under the assumption above). The ledgers list coding token usage separately. A single successful pair after repeated development trials on one synthetic tool cannot establish general savings, reliability or a speed improvement. The learned instruction stayed in the disposable installations.

## Verification

Run `bun --no-env-file evals/session/regression/local.ts e1b0a3e` for the offline suite. It passed 176 local checks, including TypeScript, build, packaging, installed hooks, 352 comparison checkpoints with no losses or gains, and 21 identical CLI runs. It also reproduced 20 historical studies including their reported misses. Reproduction does not qualify a rejected method for release. We reran all 55 current-package checks after the final guidance edit. A repeat live control again passed 289/289 with 272 requests, 241,072 input tokens and 9.839 seconds elapsed.

The [installed comparison cases](../regression/bound.ts) and [21 recovery scenarios](loop.ts) used synthetic events and scripted scores on all three hosts. Separately, [15 native CLI trials](verdict-native.json) ran real Codex, Claude Code and Antigravity clients with scripted coding and decision models. The unscripted experiment above used live coding and decision models on Codex CLI only. The desktop audit found trusted hooks with trace capture disabled and no live thread evidence. We left capture disabled. None of these results establishes a human-submitted desktop run.
