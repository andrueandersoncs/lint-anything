# Original selective learning acceptance record

> **Historical results.** This record covers the original selective implementation. After an intervening fixed-guidance experiment, the [400-message comparison](comparison/README.md) led us to restore decision model detection. See the [current evaluation](README.md) for the package checks.

December 15, 2026 · [Specification](../../docs/automate-lint-rule-generation.html) · [Reproduction commands and measurements](README.md)

These are observations from synthetic Git projects using the locally packed package. **Project** is the scripted installed-package replay. **Detector** is the labeled Clef replay. **Benchmark** is the three-way paired experiment. The other names identify live Codex and Claude Code runs. The agent received the task and project files, with the installed hooks and skill. The harness recorded hook input and output, model decisions and the resulting files. It supplied starting rules or pending records for scenarios that require them. Fault runs used an unavailable endpoint or forced low violation scores. None of these runs used the user's source files as examples.

For fresh live runs, install the tarball in a disposable Git project, run setup for the chosen clients, enable project hooks and configure the decision model. Follow each linked scenario. Preserve the starting files, wrap the installed hook commands with input and output logging for synthetic fixtures only, and compare the agent's edits with the saved examples and history. Resume a session for follow-up questions and start a new one for independent support. Never use the same held-out pair to tune and approve a draft.

## Agent integration

| AC | Evidence and observed result |
| --- | --- |
| [1.1](../../docs/automate-lint-rule-generation.html#ac-1-1) | Project ran each setup twice. Each config kept its unrelated command and one hook per installed event. |
| [1.2](../../docs/automate-lint-rule-generation.html#ac-1-2) | Codex `timing` and Claude Code `claudeLive` received the checkout prompt and session ID. Clef classified it. The agents received the skill instruction before editing. |
| [1.3](../../docs/automate-lint-rule-generation.html#ac-1-3) | `realTests` ran two checkout tests. Both passed. No prompt guidance, candidate rule or active rule appeared. |
| [1.4](../../docs/automate-lint-rule-generation.html#ac-1-4) | Project classified the discount correction without a transcript. The same event returned success and no injection during an outage. In `offline` the agent still moved the discount. |
| [1.5](../../docs/automate-lint-rule-generation.html#ac-1-5) | `checkout` learned pricing on the first correction. In a fresh session `vipcheckout` generated a member discount route, received a Stop block and delegated the calculation before finishing. `vip` also did this in Claude Code's project with Codex. |
| [1.6](../../docs/automate-lint-rule-generation.html#ac-1-6) | Project compared cold CLI runs before and after setup. Both returned 1 for the same violation with identical stdout, stderr and paths created or modified. |

## Detection and measurement

| AC | Evidence and observed result |
| --- | --- |
| [2.1](../../docs/automate-lint-rule-generation.html#ac-2-1) | Benchmark turns 0 and 1 sent the preceding checkout source and current prompt to Clef. Only the correction injected drafting guidance. |
| [2.2](../../docs/automate-lint-rule-generation.html#ac-2-2) | Detector selected draft, false-positive investigation, inactive candidate and skip for the four inputs in order. |
| [2.3](../../docs/automate-lint-rule-generation.html#ac-2-3) | Benchmark rotated three modes over eight matched inputs with identical starting files, history, LLM and temperature. Disabled used only a path parameter and result schema. |
| [2.4](../../docs/automate-lint-rule-generation.html#ac-2-4) | Selective precision and recall were 4/4 and 4/4. Fixed scored 4/6 and 4/4. First drafts caught 3/4 and 2/4 hidden violations and accepted 2/4 and 3/4 allowed examples respectively. |
| [2.5](../../docs/automate-lint-rule-generation.html#ac-2-5) | [Benchmark tables](README.md) report combined cost, paired median and p95 latency to first read, and extra input tokens for all eight and the four routine turns. |
| [2.6](../../docs/automate-lint-rule-generation.html#ac-2-6) | Detector marked only the requested move as a correction. It requested drafting and skipped the explanation. |
| [2.7](../../docs/automate-lint-rule-generation.html#ac-2-7) | Only the future-template requirement scored durable. `dates` activated a customer email rule. The factual question was skipped. |
| [2.8](../../docs/automate-lint-rule-generation.html#ac-2-8) | Only the helper requirement scored observable. `auth` verified the missing and present authorization calls. The mental step was skipped. |
| [2.9](../../docs/automate-lint-rule-generation.html#ac-2-9) | Only formatting scored as an exception. `exceptionNew` accepted formatting and caught discounts. `loggerBroad` started with the same blanket ban and added request logging while leaving pricing and its suite byte-identical. An earlier `exception` draft stayed inactive after an uncertain final fee verdict. |
| [2.10](../../docs/automate-lint-rule-generation.html#ac-2-10) | With the same finding and code, only the rejection triggered investigation. The line question was skipped. `display` reproduced and fixed the false alarm. |
| [2.11](../../docs/automate-lint-rule-generation.html#ac-2-11) | Only the local request scored temporary. `only` changed the timeout without learning. `timeout` changed it and verified a repository-wide rule. |

## Interpreting feedback

| AC | Evidence and observed result |
| --- | --- |
| [3.1](../../docs/automate-lint-rule-generation.html#ac-3-1) | `flag` identified a behavior switch, `reuse` used the existing quote, `provider` isolated Stripe, `tests` proposed an observable assertion, and `currency` allowed display while retaining calculation checks. `prototype` and the neutral question in `explain` produced no rule. |
| [3.2](../../docs/automate-lint-rule-generation.html#ac-3-2) | The same question triggered the switch concern after an objection in `flagPrior`. Forwarding ordinary data in `flagData` led to an explanation only. |
| [3.3](../../docs/automate-lint-rule-generation.html#ac-3-3) | `approval` preserved the approved handler as the pass. The paired version omitting the cause was a violation. |
| [3.4](../../docs/automate-lint-rule-generation.html#ac-3-4) | Neither `ambiguous` after three changes nor `prototype` created a candidate rule or an active rule. |

## Capture and verification

| AC | Evidence and observed result |
| --- | --- |
| [4.1](../../docs/automate-lint-rule-generation.html#ac-4-1) | Project checked both installed commands for pre-edit capture and skill instructions on the correction and empty output on the next test request. |
| [4.2](../../docs/automate-lint-rule-generation.html#ac-4-2) | `checkout` saved the exact uncommitted source, including its import and trailing newline, at src/routes/checkout.ts. Its passing source matched the edited file. |
| [4.3](../../docs/automate-lint-rule-generation.html#ac-4-3) | `checkout` reached the local discount, delegation and display cases. The final delivery pair flagged a local fee and accepted delegation before activation. |
| [4.4](../../docs/automate-lint-rule-generation.html#ac-4-4) | Project skipped the fee path with a narrow selector. `fee` forced a false pass. Both retained the service implementation, original rule and suite with the draft outside rules. |

## Project memory

| AC | Evidence and observed result |
| --- | --- |
| [5.1](../../docs/automate-lint-rule-generation.html#ac-5-1) | Codex `receipt` recorded one session, a receipt example and unresolved scope in inactive Markdown. No transcript or active rule appeared. |
| [5.2](../../docs/automate-lint-rule-generation.html#ac-5-2) | Claude Code `shipping` saw the Codex proposal in the same checkout and added one session to that record. Other clean repositories had no such proposal. |
| [5.3](../../docs/automate-lint-rule-generation.html#ac-5-3) | `blanket` recorded the carrier exception against the all-email proposal. Support stayed at one and the proposal remained conflicted. |
| [5.4](../../docs/automate-lint-rule-generation.html#ac-5-4) | `datepromote` verified and activated one rule with supporting guidance. `datesfail` missed a violation and remained pending. Project separately rejected an unrelated guide. |
| [5.5](../../docs/automate-lint-rule-generation.html#ac-5-5) | Project checked visible support and expiry dates, dismissed currency and advanced the date record past expiry by backdating its window. SessionStart closed it. Rules and lint output stayed unchanged. |
| [5.6](../../docs/automate-lint-rule-generation.html#ac-5-6) | `explicit` verified discount choice versus delegation immediately. `failed` forced a missed violation and activated nothing. |
| [5.7](../../docs/automate-lint-rule-generation.html#ac-5-7) | In `newquote` the agent first wrote the duplicate. After feedback it reused the shared function and retained one inactive record with the drift rationale, example and unresolved scope. |
| [5.8](../../docs/automate-lint-rule-generation.html#ac-5-8) | `repeat` resumed twice and `repeatFresh` used a new session. One proposal held both sessions. Project also checked counts 1, 1, 1, 2 after each write. |
| [5.9](../../docs/automate-lint-rule-generation.html#ac-5-9) | `invoice` and `invoice2` supplied two templates and a guide. History covers both revisions of both templates. One rule replaced the pending item. `invoicescan` caught manual formatting in renewal. |
| [5.10](../../docs/automate-lint-rule-generation.html#ac-5-10) | `retry` recorded payments without idempotency keys as an exception. The pending blanket rule gained no support and stayed inactive. |
| [5.11](../../docs/automate-lint-rule-generation.html#ac-5-11) | `confirmed` saved the unchanged receipt as a pass, retained the discount violation and all earlier expectations, and revised a single pricing rule without a candidate. |
| [5.12](../../docs/automate-lint-rule-generation.html#ac-5-12) | `vague` and `column` discarded the reactions. No active rule or pending preference resulted. |

## Maintaining active rules

| AC | Evidence and observed result |
| --- | --- |
| [6.1](../../docs/automate-lint-rule-generation.html#ac-6-1) | In `newstripe` the agent wrote a direct call, then fixed the order handler and verified direct access, interface and adapter cases. The next purchase handler was flagged. `newstripe2` corrected it without adding a second rule. |
| [6.2](../../docs/automate-lint-rule-generation.html#ac-6-2) | `dispute` reproduced the finding, left the receipt unchanged and revised one rule. History shows display passing and the local discount still violating. |
| [6.3](../../docs/automate-lint-rule-generation.html#ac-6-3) | `miss` changed both skipped $50 examples to the expected violation and pass. `missscan` caught the new $75 threshold in the same directory. |
| [6.4](../../docs/automate-lint-rule-generation.html#ac-6-4) | `merge` received only a checkout test request. SessionStart prompted automatic review. Both discount and fee pairs passed before retirement. Project retained both originals when the discount was skipped or a fee was accepted. |
| [6.5](../../docs/automate-lint-rule-generation.html#ac-6-5) | `dispute` recorded the correction, previous and proposed text and every verdict. `badrevision` reproduced the finding before forced false passes exposed a missed discount. The original stayed active. `fee` also recorded a failed discount check and identified pricing as retained. |

The results describe these runs. Agents can follow earlier editing restrictions, and model judgments can vary. In a separate read-only run the agent acknowledged the formatting error and left the rule untouched. Verification blocks uncertain and incorrect drafts. Inspect the Markdown history before sharing learned rules.
