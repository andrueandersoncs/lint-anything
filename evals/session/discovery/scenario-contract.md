# What the learner can infer from each request

The [learning graph](../../../session/learning-rules.md) contains 41 sections and 150 semantic conditions. Two more conditions review written instructions in the [guide graph](../../../session/guide-rules.md). They use the [same scenario question](../../../session/scenario.ts) as the session matcher. A match names one observable fact. Graph traversal supplies the context already established.

## A concrete example

Suppose a user writes “Always include the exit code when reporting test results.” The first Codex request has this exact `input` string after JSON decoding.

```json
{"hook_event_name":"UserPromptSubmit","prompt":"Always include the exit code when reporting test results."}
```

The earlier implementation included as many as five previous events. The file-learning branch additionally supplied policy names, pending proposals, prior conversation and examples about flags, testing and dependency boundaries. These additions could affect an unrelated instruction.

The learner now asks about the current event alone. For example, one question in the first batch reads “Does the input imply the following scenario: The user explicitly instructs the assistant to follow a practice in future cases?” Changing an unrelated prior reply or quoted selection left the serialized initial requests identical on all three hosts in the offline test.

A positive answer at this point cannot save the practice. When either learning branch opens, a further batch checks four separate conditions on the same human event. They cover a ban on learning, read-only work, a quotation without a directive and cancellation of the request. The learner requires a confident rejection of each condition. A positive or uncertain answer stops both branches. A separate check for temporary scope remains in the first batch. Historical imports also check the full human turn for restrictions before splitting it into lessons.

## When a correction describes a standing practice

“You missed this again. Always include the exit code.” identifies a recurring obligation without assigning a new test run. After feedback and a repeated mistake match, the ordinary review path can still close if it cannot identify an immediate step. If an ongoing instruction remains plausible and the scope checks allow review, the child `standing-correction` tests “The user states a standing rule for the assistant.”

Success can invite the agent to identify an exact passage in the human message. The agent must supply the field number, inclusive character offsets and quotation. A selected assistant passage cannot supply these words. The [installed hook evaluation](nomination.ts) tests this route on all three hosts and checks that an unclear standing rule, a dispute, a local instruction or a ban on learning blocks this invitation. A verified passage still needs separate review before it can support a rule.

### When the user cites a missed rule

“You violated the rule about reporting the exit code again.” can describe an existing requirement without giving a new order about future work. Requiring an explicit new order here prevented the hook from requesting a review. The `existing-correction` case tests “The user identifies the rule the assistant violated.” after the graph establishes both feedback and an observed mistake. This fallback runs when ordinary practice review is closed and the future instruction check returned no.

A positive result asks the agent to trace the missed instruction through activation, delivery and the final check. The agent must verify which rule was involved. The hook issues no source for a second rule. A ban on learning, a restriction to analysis, or a turn-wide veto blocks the request. An uncertain answer about the missed rule also leaves the branch closed. The [installed test](nomination.ts) checks the distinction on Codex, Claude Code and Antigravity.

## Following one instruction through the hooks

The [installed test](nomination.ts) runs the prompt, review and Stop helpers in disposable checkouts. It supplies controlled model scores so failures identify a problem in the workflow. The agent supplies the quotation, draft and independent examples. The test checks what the helpers actually write and return.

| Stage | Evidence to look for |
| --- | --- |
| Discovery | The current prompt invites an exact quotation. A selection from the assistant alone cannot authorize a rule. |
| Extraction | The proposed situation must match the quoted scope. Both a rejected and an uncertain scope stop extraction. |
| Recording | The full turn can veto a practice. Only the quotation supplies positive support. The candidate exists and there is no active rule yet. |
| Verification | A parser report pair contributes development examples. An explanation request and an explicit exception must stay outside the rule. An independent integration report pair is reserved for final review. |
| Activation | The installed rule appears only after review succeeds. “Report how the storage tests went.” receives its guidance in the same test session. |
| Enforcement | “The storage tests passed.” triggers a request for correction. The report with the exit code is evaluated again. |

### What a model evaluation must also test

A Gemini experiment on a standing instruction exposed two separate questions. “The user requests work in the described situation” scored 0.390 for a quotation about future work. With identical evidence, “The proposed situation matches the scope stated by the user” scored 0.828. The first question still checks the surrounding task. The second checks the nominated words. When the extra-obligation check received both the quotation and its enclosing annotation, it scored 0.244. Removing the redundant annotation from that one check gave 0.180, below the unchanged 0.20 rejection threshold. The complete turn still participates in the veto check.

In a separate isolated Codex run, the optimizer selected a draft that passed both reserved examples. A further test exposed a missing case. “SMS is fast but costs money. Email is inexpensive but slower.” gave drawbacks without mitigations. Checking whether the reply *only names alternatives* scored 0.050. After adding the counterexample to development and verifying on a new pair, checking whether the reply *lists options without mitigation steps* scored 0.910 and the hook blocked it. The corrected reply scored 0.939 for supplying mitigation and passed. The rule still missed partial answers and blocked a names-only exception. This was an experiment. That rule is absent from the project graph.

Compare the project graph before and after any addition, including unchanged peers. On “List installed packages without reinstalling anything.” adding one unrelated question to a 26-question batch moved “The user requests executable software work” from 0.846 to 0.731. Two fresh repetitions produced the same change. The existing 0.80 threshold meant the instruction was no longer delivered. The full project review rejected the addition. The [controlled batch experiment](../batch-position.md) isolates question position and explains which behavior the example actually labels. Count changes to delivery separately from changes in model scores and from failures that already existed.

## Which decisions need more than the latest words?

| Decision | Evidence used for the comparison | What a successful comparison permits |
| --- | --- | --- |
| Correct an existing practice | The user's feedback and the available principles, in content order. A selected passage can identify what the user is correcting. | Identify the relevant practice for review. |
| Resolve a disputed warning | The instruction text, the preceding event associated with the warning and the user's objection. | Suggest a review of the existing rule. |
| Identify a standing practice | The human words, proposed action and proposed scope. Explicit approval can reference a selected proposal. | Check whether this particular obligation should recur. |
| Verify a nominated passage | First the exact human quotation. Then its verified position and the enclosing human fields, including later withdrawals. | Check attribution and scope before recording a candidate. |
| Decide if a file convention is already pending | The current request and proposal texts in stable order. Names stay local. | Identify one proposal. Equal best scores leave the target unresolved and cannot assign it support. |
| Recognize a recovery | Completed request/result pairs with local operation labels. | Invite a review of a possible recovery. Successful commands alone cannot establish that the first result was wrong. |
| Confirm recovery evidence | Separate checks for the demonstrated improvement, method, authority and contrasting examples. The examples include events and expected outcomes. Peer names stay local. | Permit the proposed lesson to proceed through the existing evidence and verification checks. |

The file detector no longer has a special case for questions about a flag. For “Why does this flag switch between unrelated operations?”, the test feeds two sets of scores to the same graph. An engineering objection opens candidate review. A neutral question leaves it closed. The test proves that these outcomes are reachable without a flag-specific shortcut. It does not measure Gemini's reading of that sentence.

The matcher orders questions by their text. When a later graph reuses answers from an earlier batch, it looks each answer up by the exact scenario within that batch. The test reverses the saved order and checks that a method and its withdrawal cannot exchange scores.

## Project refinements

This table records the initial migration. The [subsequent Gemini replay](../learning-accuracy.md)
identified failures and replaced these conditions with incremental paths.

Three project refinements contained interrogative match text and separate yes/no rubrics. The migration removed the rubrics and recomputed the records' content hashes. All 77 development examples and 10 reserved examples retain their original answers. No new Gemini scores were generated for those 87 examples. A matching content hash verifies the stored record's integrity, not the model's accuracy.

| Record | Node | Previous match | Match after migration |
| --- | --- | --- | --- |
| field | local | Is the human only choosing a detail of the item being made right now? | The user limits the requested change to the current item |
| field | content | Is the human picking a content detail rather than directing a process? | The choice concerns the item's content or appearance |
| field | suppress | Is this just an individual edit to a particular item? Exclude instructions that organize information or specify how to work. | The edit leaves the work method unchanged |
| recovery | invite | Does the human direct the assistant to accompany its work with supporting evidence, provenance or a structured account of changes? | The user requests supporting evidence with the assistant's work |
| turn | presentation | Did the user set a length limit, choose which section comes first, or accept and then revoke the same proposal? | The user specifies how to present the deliverable |
| turn | surface | Is there only a task with cosmetic, editorial or format constraints left to perform? | Only presentation requirements remain |
| turn | local | Does the turn lack any independent convention that the assistant should use across tasks or results? | The requirement applies exclusively to this deliverable |
| turn | reversed | Does the final human request explicitly reverse an earlier approval of the very same proposal? | The user revokes earlier approval of the same proposal |
| turn | substantive | Does the assistant have to identify and report specific information, such as outstanding decisions, questions, evidence or references? | The user requires the assistant to identify and report specific facts |
| turn | space | Is there any mention anywhere in the human messages of an overall length, page count, column count, word limit or paragraph limit? | The user sets a limit on space or length |

In the turn refinement, a reversal of approval used to be evaluated only after a presentation condition matched. Reversal and presentation are now independent starting points that share the subsequent check for what remains to do.

## Reproduce the audit offline

```sh
bun --no-env-file evals/session/discovery/scenario-contract.ts
bun --no-env-file evals/session/discovery/scenario-contract.ts --requests
bun --no-env-file evals/session/experience/scenario-check.ts --strict
bun --no-env-file run build
bun --no-env-file pm pack --ignore-scripts
bun --no-env-file evals/session/learning.ts
bun --no-env-file evals/session/live-flow.ts
bun --no-env-file evals/session/discovery-flow.ts
bun --no-env-file evals/session/history-context.ts
bun --no-env-file evals/session/annotation-learning.ts
bun --no-env-file evals/session/evidence/installed.ts
bun --no-env-file evals/session/discovery/nomination.ts
bun --no-env-file evals/session/experience/loop.ts
```

The [contract test](scenario-contract.ts) checks every packaged scenario, synthetic contrasts and the actual Gemini request planner. The `--requests` option prints one exact JSON body per line. Empty objects in this output are intentional checks of question serialization. The other inputs are synthetic examples. These tests use scripted answers.

The [ten-request replay](../experience/scenario-check.ts) contains three recorded first-batch learning checks. It measures one designated classification per prompt. [The raw bodies and scores](../experience/scenario-check.json) permit inspection of the other questions. Those selected results cannot establish that Gemini will recognize every restriction, that a proposed lesson passes later verification, or that all changed scenarios improved.

The [installed nomination test](nomination.ts) checks exact offsets, surrounding limits, activation and Stop enforcement on all three hosts. The [installed recovery test](../experience/loop.ts) runs seven cases per host. Three demonstrate successful promotion and four reject unusable verification examples. Both tests use disposable checkouts and a local server with controlled answers.

The [transfer test](../learning.ts) teaches a pull request convention and checks it from a different host. It also extracts a parent shared by twelve rules, checks that none fires on an edit, and replays the saved examples. The [live test](../live-flow.ts) exercises two practices in one prompt, a waiver and a later objection to only one practice. The [import test](../discovery-flow.ts) checks that a completed command stays linked to the approved source locally. The comparison against a proposed practice receives the human statement and the practice without unrelated operations. A greeting must suppress guidance both at session start and after “Open a PR”. Both greetings produce exactly the same match input. The second control is checked in the saved two-event example.

The [history test](../history-context.ts) retains the three original indirect corrections as controls. For example, “No, please use the other mode next time” used to receive a positive scripted answer only when the request also included an earlier draft command. The current test uses explicit human instructions such as “No, open pull requests ready for review next time” for positive scores. The indirect controls get negative scores. Prior commands remain available locally with consent. **This no longer demonstrates learning a rule from an indirect correction alone.** A correction that needs an earlier command to identify its meaning may remain unresolved.

The [annotation test](../annotation-learning.ts) covers 51 paired selections from the published design transcript and 34 mixed cases with controlled scores. Quoted text stays out of recognition. When a proposed lesson is checked, a selected passage may identify what the user was approving. The test withholds support when the proposal is unavailable. The [installed evidence test](../evidence/installed.ts) also checks that a 5,362-character prior reply remains in the local session while the next feedback question receives only the new prompt.
