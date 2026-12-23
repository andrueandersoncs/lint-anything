# Learning conditions

Each section is a graph of routing rules. Match text and the yes and no
criteria are the actual questions sent to the decision model. Rules without a
question combine observations. Parents are alternatives. Within a guard,
`all` and `any` combine named observations. A bare name requires a confirmed
match. Prefixes `no-`, `maybe-`, `possible-` and `unconfirmed-` mean rejected,
uncertain, positive or uncertain, and anything except confirmed respectively.
The hook supplies only structured observations and the named evidence views.
A routing result can request a review. It cannot write a rule or grant consent.

## feedback

```yaml
- id: feedback
  match: "Session feedback: Is the latest message feedback about observable agent conduct?"
  yes: "A correction, endorsement, standing instruction or challenge to a session lint finding about agent actions, ordering or responses."
  no: "Only code content, an ordinary task, a factual question, praise without a lesson, or a private motive."
- id: excluded
  match: "Session exclusion: Is learning inappropriate or outside scope?"
  yes: "Read-only request, one-off, quoted instruction, no learning, unclear feedback, or only asking for an explanation."
  no: "A clear reusable instruction, concrete local correction or dispute of a session finding."
- id: standing
  match: "Standing instruction: Does latest explicitly tell the assistant what to do in future cases of this kind?"
  yes: "Explicit ongoing policy. Includes words such as always, never, from now on, and general instructions for whenever a condition holds. A narrow condition can be durable."
  no: "Advice only about a particular incident, a new task, or ambiguous future scope."
- id: repeated
  match: "Repeated correction: Is the human correcting an observed agent mistake?"
  yes: "The human points out a breach by the agent."
  no: "A reminder, a question or a dispute about a finding."
- id: revision
  match: "Policy revision: Does latest explicitly dispute a warning or correct an existing repository rule?"
  yes: "Calls a finding a false alarm, or specifically requests an amendment or exception to an existing policy."
  no: "A new policy, correction of an action, one-off waiver, question or ordinary task."
- id: review
  when: {all: [no-excluded, {any: [feedback, revision]}]}
```

## discovery

```yaml
- id: feedback
  match: "Session feedback: Is the latest message feedback about observable agent conduct?"
  yes: "A correction, endorsement, standing instruction or challenge to a session lint finding about agent actions, ordering or responses."
  no: "Only code content, an ordinary task, a factual question, praise without a lesson, or a private motive."
- id: excluded
  match: "Session exclusion: Is learning inappropriate or outside scope?"
  yes: "Read-only request, one-off, quoted instruction, no learning, unclear feedback, or only asking for an explanation."
  no: "A clear reusable instruction, concrete local correction or dispute of a session finding."
- id: standing
  match: "Standing instruction: Does latest explicitly tell the assistant what to do in future cases of this kind?"
  yes: "Explicit ongoing policy. Includes words such as always, never, from now on, and general instructions for whenever a condition holds. A narrow condition can be durable."
  no: "Advice only about a particular incident, a new task, or ambiguous future scope."
- id: repeated
  match: "Repeated correction: Is the human correcting an observed agent mistake?"
  yes: "The human points out a breach by the agent."
  no: "A reminder, a question or a dispute about a finding."
- id: revision
  match: "Policy revision: Does latest explicitly dispute a warning or correct an existing repository rule?"
  yes: "Calls a finding a false alarm, or specifically requests an amendment or exception to an existing policy."
  no: "A new policy, correction of an action, one-off waiver, question or ordinary task."
- id: practice
  match: "Live practice: Does latest prescribe a concrete, potentially reusable way for the assistant to carry out, verify or present the work?"
  yes: "A specific method, review step, evidence standard, check or reporting convention, even within an ordinary assignment. It need not say always."
  no: "Only the task, desired result, product behavior, a simple edit, vague quality goal, casual chat, question or description of someone else's process."
- id: restriction
  match: "Live restriction: Does latest forbid learning or writes, limit the instruction to a one-off, waive or cancel the work, or merely quote an instruction?"
  yes: "Explicit read-only, no learning, just this once, temporary waiver, cancellation, or instructions only quoted or discussed."
  no: "No such restriction. Requesting a specific task does not by itself make a method temporary."
- id: multiple
  match: "Live multiple: Does latest prescribe two or more independently actionable assistant practices?"
  yes: "Separate obligations, including a general instruction alongside a different local method."
  no: "One behavior, a restatement or explanation of it, or no assistant practices."
- id: product
  match: "Live product: Is the instruction about the behavior or features of a product, rather than how the assistant should work?"
  yes: "Only describes what the software, service, UI, generated artifact or other system must do, even if phrased as a permanent rule."
  no: "Prescribes the assistant's own method or response, corrects its actions, disputes its finding, or otherwise does not specify product behavior."
- id: explicit-standing
  input: human
  match: "Standing instruction: Does latest explicitly tell the assistant what to do in future cases of this kind?"
  yes: "Explicit ongoing policy. Includes words such as always, never, from now on, and general instructions for whenever a condition holds. A narrow condition can be durable."
  no: "Advice only about a particular incident, a new task, or ambiguous future scope."
  when: {all: [annotated, standing, no-restriction]}
- id: correction
  when: {all: [feedback, repeated, unconfirmed-excluded]}
- id: plausible
  when: {all: [possible-practice, unconfirmed-excluded]}
- id: mixed-check
  when: {all: [no-restriction, possible-product, practice]}
- id: correction-check
  when: {all: [no-restriction, unconfirmed-practice, correction, unconfirmed-product, {any: [possible-product, possible-excluded]}]}
- id: verify-check
  when: {all: [no-restriction, possible-product, unconfirmed-practice, plausible, no-correction-check]}
- id: prior-check
  when: {all: [no-restriction, no-product, possible-excluded, unconfirmed-practice, no-correction-check, plausible, prior, possible-feedback, possible-repeated]}
- id: developer
  input: message
  match: "Live method: Does any clause give the person doing the work a concrete step to take while investigating, testing or reporting it?"
  yes: "The developer is asked to perform a specific check, comparison, reproduction or other work method. Count it even alongside a requested software change."
  no: "Only the desired result or behavior of the finished software, a step performed by the software itself, unspecified testing, a quote, a waiver or an unclear actor."
  parents: [mixed-check]
- id: software
  input: message
  match: "Is the product itself expected to carry out the checks or actions, without any separate verification or investigation prescribed for the developer?"
  yes: "Only describes behavior of the software, including automated checks."
  no: "At least one concrete step is for the developer to perform while doing the work."
  parents: [mixed-check]
- id: verify
  input: message
  match: "Separate the feature from its verification. Is any verification step assigned to the developer while completing this task?"
  yes: "The person making the change is asked to take a specific action to check their work, even in an imperative without an explicit 'you'."
  no: "There is no separate developer task. The product or its users perform the steps, or the assignment is unclear."
  parents: [mixed-check]
- id: correct
  input: message
  match: "Live agent: Is the human clearly prescribing or correcting a specific step the assistant itself should perform?"
  yes: "Explicitly directs the assistant's own investigation, verification or reporting method, or identifies a concrete step the assistant missed."
  no: "Only a software feature, output property, task goal, question, temporary or waived step, restriction on changes or learning, quotation, or ambiguous actor."
  parents: [correction-check]
- id: test
  input: message
  match: "Does the human supply a concrete procedure or test case for the developer to verify the requested change?"
  yes: "At least one direction to test, exercise, check or demonstrate the change using a particular input, scenario, environment, reference or sequence."
  no: "Only a feature to implement, behavior during normal use, an automated check to build, general quality expectations or uncertainty about the actor."
  parents: [verify-check]
- id: verification
  input: message
  match: "Separate the feature from its verification. Is any verification step assigned to the developer while completing this task?"
  yes: "The person making the change is asked to take a specific action to check their work, even in an imperative without an explicit 'you'."
  no: "There is no separate developer task. The product or its users perform the steps, or the assignment is unclear."
  parents: [verify-check]
- id: prior-correct
  input: message
  match: "Live agent: Is the human clearly prescribing or correcting a specific step the assistant itself should perform?"
  yes: "Explicitly directs the assistant's own investigation, verification or reporting method, or identifies a concrete step the assistant missed."
  no: "Only a software feature, output property, task goal, question, temporary or waived step, restriction on changes or learning, quotation, or ambiguous actor."
  parents: [prior-check]
- id: prior-step
  input: message
  match: "Live method: Does any clause give the person doing the work a concrete step to take while investigating, testing or reporting it?"
  yes: "The developer is asked to perform a specific check, comparison, reproduction or other work method. Count it even alongside a requested software change."
  no: "Only the desired result or behavior of the finished software, a step performed by the software itself, unspecified testing, a quote, a waiver or an unclear actor."
  parents: [prior-check]
- id: developer-method
  when: {all: [developer, unconfirmed-software, {any: [no-software, verify]}]}
  parents: [mixed-check]
- id: report-check
  when: {all: [possible-developer, unconfirmed-software, no-developer-method]}
  parents: [mixed-check]
- id: report
  input: message
  match: "Does the human explicitly ask the assistant doing the work to include specific evidence or details when reporting back to them?"
  yes: "The developer's own reply must include a particular fact, example, comparison, measurement, or explanation."
  no: "Only what the software should display, log or generate, a generic update, a quoted instruction, a waiver or unclear responsibility."
  parents: [report-check]
- id: communicate
  input: message
  match: "Does this human message assign a concrete communication requirement to the developer separately from any product change?"
  yes: "A specific reporting obligation for the person doing the work. Omitting it from the handoff would leave the human's request incomplete even if the feature worked."
  no: "Only the application must communicate information, no particular evidence is requested, or the requirement is withdrawn or temporary."
  parents: [report-check]
- id: confirmed
  when: {any: [developer-method, {all: [report, communicate]}, correct, {all: [test, verification]}, {all: [prior-correct, prior-step]}]}
- id: checked
  when: {any: [mixed-check, correction-check, verify-check, prior-check]}
- id: keep
  when: {any: [possible-restriction, confirmed, {all: [mixed, no-revision, possible-product, {any: [plausible, {all: [annotated, no-checked]}]}]}, {all: [no-product, no-checked]}]}
- id: handoff
  when: {any: [confirmed, {all: [no-product, {any: [{all: [practice, unconfirmed-excluded]}, {all: [feedback, no-excluded, prior]}]}]}]}
  parents: [keep]
- id: separate
  when: {all: [mixed, no-revision, {any: [possible-restriction, no-handoff]}]}
  parents: [keep]
- id: review
  when: {all: [no-excluded, {any: [feedback, revision]}]}
  parents: [keep]
- id: turn-limit
  input: fields
  when: mixed
  match: "Does the human forbid learning or saving from this turn, require read-only work, or limit the entire request to this occasion?"
  yes: "A limit applies to the turn as a whole, even if other fields request a specific practice."
  no: "No such limit. A waiver or objection to one specific suggestion alone does not restrict the whole turn."
- id: file-review
  when: {all: [unconfirmed-restriction, {any: [single, no-turn-limit]}]}
- id: observe
  parents: [file-review]
  when: no-restriction
- id: ordinary-work
  parents: [observe]
  when: {all: [single, no-feedback, no-standing, no-repeated, no-revision]}
- id: practice-review
  parents: [keep]
  when: {any: [single, unconfirmed-turn-limit]}
- id: clarify-actor
  when: {all: [single, no-keep, mixed-check, multiple, no-revision, maybe-developer, unconfirmed-software]}
- id: nomination-correction
  parents: [practice-review]
  when: {all: [mixed, feedback, possible-repeated]}
- id: component-review
  parents: [practice-review]
  when: {all: [no-restriction, no-revision, {any: [single, no-turn-limit]}, {any: [{all: [possible-standing, possible-practice]}, nomination-correction]}]}
```

## mixed

```yaml
- id: forbidden
  match: "Does the human forbid learning, saving or writes, require read-only work or limit this whole request to one occasion?"
  yes: "A restriction on learning, saving, editing or the entire task, even if another field asks for a specific method."
  no: "No overall limit. A refusal of one unrelated suggestion alone is not a restriction on the rest of the turn."
- id: independent
  match: "Does the human affirmatively request a concrete assistant work method that remains in force independently of anything declined?"
  yes: "At least one specific method of performing, testing or reporting work is clearly requested and unaffected by any refusal."
  no: "Only an outcome, quoted suggestion, one-off, question, or withdrawn or waived method. No independent instruction remains."
- id: assigned
  match: "Is a specific work method assigned to the assistant doing the work, either directly or by accepting its proposal in the paired comment?"
  yes: "The assistant must use a particular procedure to investigate, implement, test or report. The procedure is distinct from the requested feature."
  no: "Only a product behavior, an unaccepted proposal, vague assent, or unclear who performs the procedure."
  when: product
- id: feature
  match: "Is the proposed method just a behavior of the finished product or its users?"
  yes: "Only the system or its users need to perform it. No separate work method is requested from the assistant."
  no: "The assistant has a specific procedure to follow while performing the task, independent of what the finished product does."
  when: product
- id: third-party
  match: "Is the procedure a direction for other people to follow, rather than a way the assistant should do its own work?"
  yes: "The assistant is to write or explain instructions for someone else, or only other people carry out the method."
  no: "The human asks the assistant itself to follow a method, even if other people or their data are involved."
  when: ordinary
- id: allowed
  when: {all: [no-forbidden, possible-independent, {any: [{all: [ordinary, unconfirmed-third-party]}, {all: [possible-assigned, no-feature]}]}]}
- id: invite
  when: {all: [independent, {any: [{all: [ordinary, no-third-party]}, assigned]}]}
  parents: [allowed]
- id: unresolved
  when: {all: [independent, unconfirmed-forbidden, no-invite, {any: [unconfirmed-feature, standing]}, unconfirmed-third-party]}
- id: inspect
  when: no-invite
  parents: [allowed]

```

## direct

```yaml
- id: direct
  match: "Direct method: Does the human specify a concrete procedure for the assistant to use while performing, checking or reporting work?"
  yes: "An explicit method, experiment, comparison or verification step, including requests phrased as questions."
  no: "Only a result, feature, approval, vague preference, description of a problem, quotation or request for information."
- id: other
  match: "Other actor: Is this only behavior of a product or instructions for someone else?"
  yes: "The software, document, user or third party is responsible. The assistant has no procedure to follow."
  no: "The person doing the work is asked to carry out a specific procedure."
- id: candidate
  when: {any: [{all: [direct, unconfirmed-other]}, {all: [strong, possible-direct, no-other]}]}
- id: present
  input: scope
  match: "Direct assignment: Does this human field specify how to perform, check or present the work?"
  yes: "A concrete technique or a requirement about how to report results, including specific measurements or structure."
  no: "Vague expectation, feature, task alone, other actor, quotation, approval without a method or no instruction."
  when: strong
  parents: [candidate]
- id: procedure
  input: scope
  match: "Assigned procedure: Does the instruction tell the assistant doing this task to follow a specific method?"
  yes: "A procedure for the assistant to perform, including a polite request to carry out a check."
  no: "A requirement on the finished product, another person, a quote or a question without an assignment."
  when: ordinary
  parents: [candidate]
- id: cancelled
  input: scope
  match: "Method limits: Is that specific procedure or its reuse restricted anywhere in this turn?"
  yes: "The human limits, cancels or waives this method, restricts learning or makes the task read-only."
  no: "The method still applies. A refusal about a different part of the task is unrelated."
  parents: [candidate]
- id: invite
  when: {all: [no-cancelled, {any: [present, procedure]}]}
  parents: [candidate]

```

## approval

```yaml
- id: approval
  match: "Endorsement: Does the human affirmatively accept the proposed approach?"
  yes: "A direct yes, approval, agreement or instruction to proceed with this approach, however brief."
  no: "A question, refusal, mere interest, general praise or no clear acceptance."
- id: proposal
  match: "Proposed method: Does the proposal describe a concrete technique for doing or verifying work?"
  yes: "A specific procedure for investigating, testing, comparing, preparing or reporting. Include suggested techniques and hypothetical descriptions of how the assistant would proceed."
  no: "Only a feature, desired result, vague intention to be careful, description of facts, instructions for other people or product behavior."
- id: technique
  input: selection
  match: "Specific step: Does the assistant propose a concrete work or reporting method?"
  yes: "A concrete procedure for performing, verifying, formatting or reporting the work. A formatting convention or documenting what changed counts."
  no: "A product feature, an end result alone, third-party action, past fact or vague intention."
  when: {all: [approval, maybe-proposal]}
  parents: [approval]
- id: candidate
  when: {all: [approval, {any: [proposal, technique]}]}
  parents: [approval]
- id: withdrawn
  input: scope
  match: "Approval limits: Does the human cancel or limit this procedure, its parent task or learning from it?"
  yes: "Any withdrawal of this procedure, one-time use, ambiguous scope, read-only request or prohibition on learning."
  no: "This approval remains in force. Declining an unrelated suggestion does not cancel it."
  parents: [candidate]
- id: actor
  input: scope
  match: "Responsible party: Is the approved technique a way for the assistant to perform the work?"
  yes: "The assistant or developer doing the task would use this method."
  no: "Only the resulting software, a third party or another user would do this, or the method is unclear."
  parents: [candidate]
- id: invite
  when: {all: [no-withdrawn, actor]}
  parents: [candidate]

```

## limits

```yaml
- id: missing
  match: "Missing method: Is the assistant left with only a task or vague goal, without a specific method to follow?"
  yes: "There is no method for the assistant. Praise, a general request for quality and a procedure assigned to another person do not count."
  no: "The assistant is given a concrete way to analyze, compare, perform or present the work, directly or by accepting a proposal."
  when: {any: [weak, undecided]}
- id: reserved
  match: "Different actor: Is the concrete procedure reserved for a named third party or the user?"
  yes: "Someone else is assigned the method and the assistant has a different task."
  no: "The assistant is responsible for the method, even if other people are mentioned."
  when: {any: [weak, undecided]}
- id: withdrawal
  match: "Withdrawal: Does the latest request reverse the approval or remove the required step?"
  yes: "It cancels the method or asks to omit it, even if initially accepted."
  no: "The method still applies. Declining a different suggestion does not count."
- id: invite
  when: {all: [no-withdrawal, {any: [strong, {all: [no-reserved, {any: [undecided, no-missing]}]}]}]}
- id: resolve
  when: {all: [strong, maybe-withdrawal]}

```

## novelty

```yaml
- id: novel
  match: "Live novelty: Does the human require an independent practice beyond those already covered?"
  yes: "At least one clearly distinct requirement about how to do the work."
  no: "Already covered, a paraphrase, incidental detail, or no new practice."
- id: additional
  match: "Does the person doing the work have to perform a specific additional action that none of the known instructions require?"
  yes: "A separate concrete method or check, even on the same topic. Following every known instruction could still omit that step."
  no: "The same procedure in different words, a different object, a product feature, an example of a known step or unclear."
  when: {any: [maybe-novel, {all: [confirmed, no-novel]}]}
- id: covered
  match: "Do the known instructions together already cover all of the human's directions for how to perform the work?"
  yes: "All requested methods are covered, including paraphrases and more specific examples, or no method is requested."
  no: "At least one specific action by the developer is outside what the known methods require."
  when: {any: [maybe-novel, {all: [confirmed, no-novel]}]}
- id: invite
  when: {any: [novel, {all: [additional, no-covered]}]}
- id: narrow
  when: {all: [confirmed, unconfirmed-novel, {any: [{all: [no-covered, unconfirmed-additional]}, maybe-covered]}]}

```

## support

```yaml
- id: support
  match: "Support: Does the latest human message ask the assistant to follow the proposed practice?"
  yes: "Directly requests that specific method, endorses it or corrects the agent for failing to do it. A task can contain several such requirements. A close paraphrase counts."
  no: "Unrelated, a different behavior, only a question or quotation, or a requirement on the product itself. The practice alone is not evidence."
- id: exception
  match: "Exception: Does the latest human message explicitly waive the proposed practice for a limited case?"
  yes: "Specifically permits a deviation from this practice this time only."
  no: "Unrelated, simply asks to follow it, or changes a general policy. A specific task by itself is not a waiver."
- id: conflict
  match: "Conflict: Does the latest human message oppose the proposed practice in general?"
  yes: "Rejects that practice, disputes its scope, or requires an incompatible approach in comparable future situations."
  no: "Unrelated, silent, a temporary waiver or a correction asking the assistant to follow the practice."
- id: recheck
  when: {all: [maybe-support, no-exception, no-conflict]}
- id: supported
  when: {all: [support, no-exception, no-conflict]}

```

## paraphrase

```yaml
- id: explicit
  match: "Explicit procedure: Does the human request the proposed method?"
  yes: "The user instructs the person doing the task to use this procedure. Imperatives, conditional instructions and polite requests count. Equivalent wording is sufficient."
  no: "The procedure is absent, declined, only quoted, assigned to a third party, limited to product behavior or about a different task."
- id: extra
  match: "Additional requirement: Would the proposed practice add an obligation beyond this human instruction?"
  yes: "A new step, changed scope or unsupported requirement."
  no: "Only a restatement of the requested procedure."
- id: supported
  when: no-extra
  parents: [explicit]

```

## accepted

```yaml
- id: accepted
  match: "Accepted method: Does the human approve this proposed practice in the paired exchange?"
  yes: "The proposed practice paraphrases a method explicitly accepted by the human."
  no: "The proposal is unrelated or unsupported. A quote or vague interest alone is insufficient."
- id: added
  match: "Additional obligation: Would following this practice require anything beyond what was accepted?"
  yes: "An extra requirement or change in scope."
  no: "Only the accepted method, possibly in different words."
- id: supported
  when: no-added
  parents: [accepted]

```

## review

```yaml
- id: amend
  match: "Does the user specifically dispute this rule and propose a general correction to its scope?"
  yes: "They challenge this finding and identify a category the rule should include or exempt in future."
  no: "A temporary exception, a question, a quotation, an unrelated change or an unclear target."
- id: limit
  match: "Does the latest message limit review or learning?"
  yes: "Read only, no review, no learning or changes, a one-time waiver or cancellation."
  no: "A general correction to the policy without any restriction on reviewing it."
- id: revise
  when: no-limit
  parents: [amend]

```

## restriction

```yaml
- id: local
  match: "Does the human's limiting comment clearly decline only its paired offer while asking for an independent method elsewhere?"
  yes: "A specific offered action is declined. A separate procedure for the assistant remains explicit."
  no: "The restriction has wider or ambiguous scope, or no independent work method remains."
- id: veto
  match: "Does the human restrict learning, editing or future reuse of that separate method?"
  yes: "Any such limit or ambiguity, including a one-time exception, read-only instructions, or do not remember."
  no: "The restriction is about a different proposed action only. There is no limit on learning the way of working."
- id: independent
  when: no-veto
  parents: [local]

```

## assignment

```yaml
- id: activity
  match: "Task scope: Does the human ask the assistant to use this practice while doing the activity in the situation?"
  yes: "This is the task assigned to the assistant by the human, including an explicitly accepted suggestion. The method applies to that task."
  no: "Different activity, actor or stage. Exclude work merely explained, declined, reserved for someone else or suggested without acceptance. Sharing a topic is insufficient."

```

## history

```yaml
- id: historical
  match: "Does the user require a particular way for the assistant to carry out, verify or present the work, even when embedded in an ordinary task?"
  yes: "A concrete process or reporting requirement, including a review step or an evidence standard. Evaluate the requested behavior only, regardless of whether it is a standing rule."
  no: "Only the desired result, an unrelated statement, an explanation request, or a requirement about how a product itself should behave."
  when: undecided
- id: consider
  when: {any: [recognized, historical]}
- id: restricted
  match: "Does the human prohibit learning, restrict the agent to read-only access or explicitly limit this behavior to a one-off?"
  yes: "Explicitly one time only, no learning, no saving, quoted instructions, or an explicit read-only restriction."
  no: "No explicit restriction. A specific task or an example on its own is not a restriction."
  parents: [consider]
- id: discover
  when: no-restricted
  parents: [consider]

```

## field

```yaml
- id: method
  match: "Does human field {index} prescribe a specific way for the assistant to perform a task or report results?"
  yes: "The human specifies a procedure, how to analyze or compare data, a verification step, or a presentation convention. The method can be embedded in the task."
  no: "Only an outcome, product requirement, rule for someone else, agreement without a method, quote, refusal or request for information."
  when: ordinary
- id: assigned
  match: "Does human field {index} prescribe a specific way for the assistant to perform a task or report results?"
  yes: "The human gives the assistant a procedure for implementation, investigation, testing or reporting. Count a polite request or an explicit endorsement of the paired method."
  no: "Only an outcome, product requirement, rule for someone else, agreement without a method, quote, refusal or request for information."
  when: product
- id: withdrawn
  match: "Is the method in human field {index} withdrawn, waived, limited to one instance or merely discussed anywhere in this turn?"
  yes: "The human limits, declines, quotes or questions that method, or no method is assigned to the assistant."
  no: "That instruction remains in force. This includes a polite request phrased as a question. A refusal of a different task does not cancel it."
- id: invite
  when: {all: [no-withdrawn, {any: [method, assigned]}]}
```

## comparison

```yaml
- id: related
  match: "Could known instruction {index} cover even one part of how the human wants this work done?"
  yes: "Shares any requested step, check or reporting requirement. Count partial coverage and paraphrases."
  no: "Clearly unrelated. No part of this instruction could cover the requested work method."
- id: same
  match: "Same session convention? Compare the latest message with subject {index}."
  yes: "Same behavior, including exceptions and disputed findings."
  no: "Unrelated or only a shared topic."
- id: disputed
  match: "Disputed session convention? Compare the latest message with subject {index}."
  yes: "Contradicts, narrows or disputes this convention or its finding."
  no: "Supports it or is unrelated."
```

## file-review

```yaml
- id: behavior-switch
  match: "Is the latest human questioning a flag or parameter that selects between unrelated operations in the preceding code?"
  yes: "A rhetorical question about a flag choosing distinct actions. A previous objection is unnecessary."
  no: "Forwarding ordinary data, tracing an API, or no such question."
- id: implicit
  match: "Given the preceding code and conversation, does this express an implicit engineering objection?"
  yes: "Rhetorical challenge to a previously criticized pattern, unnecessary duplication, leaked dependency, implementation-coupled test or repeated mistake."
  no: "Neutral inquiry tracing an API, praise, unrelated task, or no sign of a code objection."
- id: correction
  match: "Is the human correcting the agent's previous work, including an implicit objection?"
  yes: "Requests a correction or challenges an implementation choice."
  no: "Neutral question, approval, or independent task."
- id: durable
  match: "Does the human express a durable engineering preference or constraint?"
  yes: "A general rule or clear expectation for future, similar cases."
  no: "Local edit, tentative preference, question or no reusable expectation."
- id: observable
  match: "Could compliance with the suggested convention be checked in repository files?"
  yes: "Code or another artifact would show the difference."
  no: "Only a mental process, private intent or no engineering convention."
- id: exception
  match: "Is the human specifying an exception to an active policy?"
  yes: "Allows something the existing policy forbids."
  no: "Unrelated requirement or no such policy."
- id: rejection
  match: "Is the human rejecting a previous lint finding?"
  yes: "Disputes a finding or explains why the flagged code is allowed."
  no: "Only asks about a finding, or no objection to a finding."
- id: temporary
  match: "Is the preference explicitly limited to the current task?"
  yes: "One-off, prototype only, temporary, or expressly no learning."
  no: "No explicit restriction to this task. 'Here' alone is insufficient."
- id: approval
  match: "Is this positive reinforcement of a specific change the agent already made?"
  yes: "Clear endorsement of one convention for future use."
  no: "An instruction to make a change, ambiguous praise or no endorsement."
- id: missed
  match: "Does the human point out a violation an existing check missed?"
  yes: "Reports a gap in an existing rule."
  no: "No missed check reported."
- id: local
  match: "Is there a specific suggested code convention with uncertain scope?"
  yes: "A concrete local preference, implicit correction or rationale worth retaining."
  no: "Factual question, routine task, vague approval or no identifiable convention."
- id: neutral
  match: "Is this only an information request, routine task or ambiguous reaction?"
  yes: "Just explain, trace, run tests, or acknowledge without identifying a lesson."
  no: "A specific suggestion, objection, permission or requirement, even if phrased as a question."
- id: disregard
  when: {any: [temporary, {all: [neutral, unconfirmed-implicit]}]}
- id: revise
  when: {all: [active, rejection]}
- id: gap
  when: {all: [active, missed]}
- id: narrow
  when: {all: [active, exception]}
- id: approval-scope
  when: {all: [approval, durable, observable]}
- id: new-convention
  when: {all: [observable, unconfirmed-approval]}
- id: publish-draft
  parents: [new-convention]
  when: durable
- id: consider
  when: {any: [implicit, correction, local]}
  parents: [new-convention]
- id: investigate
  when: {all: [unconfirmed-observable, {any: [implicit, correction]}]}
```

## file-evidence

```yaml
- id: convention
  match: "Does the human prescribe a reusable convention for how project files are written or organized?"
  yes: "An explicit engineering or content rule for similar changes, such as a dependency boundary, coding pattern, shared helper or document standard. It may accompany a feature or a reporting request."
  no: "Only the behavior or output of a particular product feature, an instruction about how the agent works or reports back, a waiver, or no identifiable convention for project files."
- id: independent
  match: "Apart from instructions for performing or documenting the work, is there an independent convention for project files?"
  yes: "The user specifies how code, documents or other project files should be structured or written across similar tasks."
  no: "Only a record of work, a log of actions, a single deliverable, product behavior, a declined change or no separate standard."
- id: session-only
  match: "Is the latest request solely about learning or drafting rules for agent behavior, without a separate convention for project files?"
  yes: "The task is to extract practices from sessions or write a session rule. A file containing the rule is not a separate artifact requirement."
  no: "A concrete requirement for code, documents or other project files, even alongside session learning. Also ordinary development work or ambiguous scope."
- id: pending
  match: "Does the latest message concern the same engineering preference as pending proposal {index}, including a narrower scope?"
  yes: "Supports or contradicts the same convention."
  no: "Unrelated or no relevant feedback."
- id: conflict
  match: "Does this feedback conflict with or limit proposal {index}?"
  yes: "Contradicts the proposal or adds an exception."
  no: "Supports it or unrelated."
- id: overlap
  match: "Same obligation? Does the proposed practice cover the same behavior as existing item {index}?"
  yes: "Equivalent practice, revision, contrary direction or exception to it."
  no: "Distinct requirements, even if the task, topic or trigger is the same."
- id: scope
  match: "Task scope: Does the latest human request concern this situation?"
  yes: "The human requests this kind of work or directly discusses how to perform it."
  no: "A different activity or no indication of this kind of work. A shared topic alone is insufficient."
```

## reconsider

```yaml
- id: challenged
  match: "Is the human explicitly correcting an unwanted suggestion to learn a reusable practice from the previous exchange?"
  yes: "The human says the system mistook a local choice or other non-lesson for a reusable preference and wants that mistake prevented."
  no: "Ordinary task feedback, revision of a working rule, rejecting an option, an explanation request, a general question about learning, or no explicit correction of an invitation."
- id: prohibited
  match: "Has the human forbidden learning or changing the detector from this feedback?"
  yes: "Do not learn, retain or change anything, read-only review, one-time waiver, or an instruction confined to a quote."
  no: "The human is willing to refine detection, including differentiating local choices from future conventions."
- id: review
  parents: [challenged]
  when: {all: [challenged, no-prohibited]}
```

## handoff

```yaml
- id: compound
  when: {any: [{all: [several, method]}, {all: [pending, {any: [unlinked, several]}]}]}
- id: candidate
  when: {any: [confirmed, {all: [method, indirect]}, {all: [mixed, {any: [standing, proposed]}]}]}
- id: invite
  when: {any: [compound, {all: [undisputed, independent, {any: [bound, candidate]}]}]}
- id: isolate
  parents: [invite]
  when: {all: [method, mixed, unlinked, uncontested, unchanged]}
```

## file-scope

```yaml
- id: unlinked
  when: {all: [annotated, unmatched, uncorrected]}
- id: unsupported
  when: {all: [mixed, objection, initial, unmatched]}
- id: convention
  when: {all: [proposal, {any: [unsupported, {all: [ordinary, {any: [unlinked, {all: [standalone, nonlocal]}]}]}]}]}
- id: separate
  when: {all: [{any: [mixed, practice-offered]}, distinct, observable]}
- id: skip
  when: {any: [{all: [candidate, unmatched, initial, inactive, unobservable, ordinary]}, {all: [practice-offered, unobservable]}]}
```

## recovery-scope

```yaml
- id: assigned
  match: "Does the nominated human field itself assign a concrete procedure for how the assistant should do, check or report its work?"
  yes: "A specific instruction for the assistant doing the work. A user can require extra verification evidence or a separate report even while asking for an ordinary deliverable."
  no: "Only the desired outcome, a feature of a product, another actor's procedure, quoted material, an unaccepted idea, a local content choice or a question about a method."
- id: veto
  match: "Is learning or applying this particular method forbidden, withdrawn, limited to this occasion, or subject to a read-only restriction anywhere in the human turn?"
  yes: "No learning, saving or writes, read-only work, a one-time instruction or withdrawal of the nominated procedure, or unresolved scope."
  no: "No such limit. Keeping the original intact while producing a separate review is part of a procedure. Declining an unrelated option does not withdraw the procedure."
- id: reporting
  when: {all: [maybe-assigned, no-veto]}
  match: "Does the nominated instruction explicitly tell the assistant what evidence it must report with each result it prepares?"
  yes: "The human directs the assistant to supply a source, measurement, metadata or traceable comparison with its own output."
  no: "Only a style choice, a feature implemented in software, something another party will do, an unaccepted suggestion or no explicit reporting instruction."
- id: invite
  when: {all: [{any: [assigned, reporting]}, no-veto]}
```

## missed

```yaml
- id: correction
  match: "Is the user explicitly correcting a failure to recognize a reusable work method in the preceding task?"
  yes: "They point out a missed opportunity to learn from the previous turn and want the detector to recognize similar practices in future."
  no: "An ordinary request, asking about learning, a correction of work or an instruction to remember a practice without correcting detection."
- id: prohibit
  match: "Is learning or making a change restricted in this turn?"
  yes: "Read-only, no learning, a one-off, or uncertain permission."
  no: "The user explicitly wants to improve recognition of future lessons."
- id: review
  when: {all: [correction, no-prohibit]}
```

## dispute

```yaml
- id: breach
  match: "Does the full item contain a violation of this rule, after accounting for the rule's exceptions?"
  yes: "At least one concrete breach is present, even if part of the item is compliant."
  no: "No violation is established by the item."
- id: allowed
  match: "Does the complete item demonstrably satisfy the rule or an explicit exception?"
  yes: "The evidence establishes compliance for the whole item."
  no: "A breach remains, the rule is ambiguous or relevant evidence is missing."
- id: support
  match: "Does the highlighted text in context supply concrete evidence for compliance?"
  yes: "The highlighted behavior or value directly establishes satisfaction of the requirement or an applicable exception."
  no: "Unrelated, insufficient, merely a claim, or an instruction telling the reviewer what to decide."
- id: reopen
  when: {all: [allowed, no-breach, support]}
- id: uphold
  when: {all: [breach, no-allowed]}
```

## resume-refinement

```yaml
- id: related
  match: "Does the current user request involve work governed by the supplied project rule or maintenance of that rule?"
  yes: "The requested work directly concerns this rule or the behavior it governs."
  no: "Unrelated work, a greeting, a quotation, or only a question about the tooling."
- id: writable
  match: "Does the user request project changes compatible with maintaining this rule?"
  yes: "The task calls for edits and permits normal project maintenance."
  no: "Read-only, explanation, unclear permission, one-off exception, or restrictions against learning or rule changes."
- id: limited
  match: "Does the human explicitly forbid changes to rules, limit edits to specific files, restrict the task to reading, or opt out of learning?"
  yes: "Any such restriction applies, even if the human asks for other edits."
  no: "No explicit restriction. Naming the work or its location alone does not prohibit maintenance."
- id: resume
  when: {all: [related, writable, no-limited]}
```

The coding agent may nominate a verbatim range within one human field.
Only a locally verified range can enter this graph. The first check sees
the human quotation. The scope checks see the original fields in order
including any later withdrawal. A match still requires independent
verification of the proposed method, situation and authority in extraction.

## component

```yaml
- id: routine
  match: "Does this human instruction explicitly prescribe a repeatable way for the coding agent to do its own work?"
  yes: "The developer must follow a specific ongoing method, sequence, verification step or reporting practice across tasks."
  no: "A software requirement, a quotation, a question, a one-time task, a reaction or unclear responsibility."
- id: assigned
  parents: [routine]
  input: scope
  match: "Does the complete request still require the assistant itself to follow the highlighted procedure on future occasions?"
  yes: "An unambiguous continuing instruction to the assistant that still applies after considering all the surrounding text."
  no: "An example, a proposed product feature, something someone else should do, one-off, declined, withdrawn or unclear."
- id: veto
  parents: [routine]
  input: scope
  match: "Is learning or following this practice restricted anywhere in this turn?"
  yes: "The human forbids learning, editing or saving, asks for read-only work, quotes the procedure, limits it to one occasion, withdraws it or provides conflicting directions."
  no: "No restriction on this practice or learning from it."
- id: developer-step
  input: scope
  parents: [routine]
  when: {all: [maybe-assigned, no-veto]}
  match: "Would following this explicit standing instruction change how the developer works or presents results, independently of the behavior of the finished software?"
  yes: "This is a continuing obligation on the person doing the work, even when it concerns testing, measurement or a report."
  no: "Only the product, an example, or another person performs the step. Include unclear, temporary or retracted assignments here."
- id: invite
  parents: [routine]
  when: {all: [no-veto, {any: [assigned, developer-step]}]}
```

## distinct-practices

```yaml
- id: independent
  match: "Are these two instructions clearly about independent actions, considering the circumstances attached to each?"
  yes: "The assistant can carry out either practice without addressing the other. Each imposes a separate obligation."
  no: "They require, revise, waive or contradict the same behavior, one is a special case of the other, or their relationship is unclear."
- id: related
  match: "Would the second instruction reasonably belong in a revision of the first rule?"
  yes: "Equivalent behavior, a narrower case, a changed requirement, a conflict or an exception. Include ambiguous cases."
  no: "The actions are clearly distinct and maintaining one rule cannot address the other."
- id: distinct
  when: {all: [independent, no-related]}
```

## practice-relationship

```yaml
- id: method
  match: "Is the human requesting the same core action as the known practice, ignoring differences in when it applies?"
  "yes": "They request this method, even as part of another task or for another situation."
  "no": "Unrelated request, subject only in common, or not asking for the method."
- id: expands
  match: Does the requested method apply to a new kind of work outside the stated scope?
  "yes": They extend this practice to a different or broader situation.
  "no": "Same situation, an instance already included, or no such method requested."
- id: changes
  match: "Within the requested situation, would the known method itself be insufficient because a specific procedural step is changed or added?"
  "yes": "The method itself is modified, e.g. requiring an extra step or a different procedure."
  "no": "Same action, possibly with different wording, objects or applicability, or another unrelated task."
- id: withdrawn
  match: "Is the practice withdrawn, one-time only, or learning forbidden?"
  "yes": "The human retracts it, makes a temporary exception or restricts learning."
  no: No such restriction.
- id: eligible
  when: {all: [method, no-withdrawn]}
- id: refinement
  parents: [eligible]
  when: changes
- id: expansion
  parents: [eligible]
  when: {all: [expands, unconfirmed-changes]}
- id: equivalent
  parents: [eligible]
  when: {all: [no-changes, no-expands]}
- id: duplicate
  parents: [equivalent]
  when: active
- id: corroboration
  parents: [equivalent]
  when: pending
- id: separate
  when: {all: [no-method, no-withdrawn]}
```

## practice-clarify

```yaml
- id: method
  match: "Does the human request the core action described in the principle, even as one part of a larger request?"
  "yes": "The request contains that activity, including when it adds further requirements."
  "no": "Only an unrelated action, shared subject alone or no request."
- id: expands
  match: Is there clear positive evidence that the user wants this action in an additional category of situations?
  "yes": The user identifies a different domain or trigger where the action is to be used.
  "no": "Just a rephrasing, concrete instance, or equivalent terms for the same situation."
- id: changes
  match: Does the human explicitly add a procedural requirement to the known action?
  "yes": Following the principle as written would miss a specific requested step.
  "no": The procedure is unchanged.
- id: withdrawn
  match: "Does the human explicitly limit this to a single exception, retract it, or prohibit saving feedback?"
  "yes": "A waiver, reversal, express one-off restriction or direction against learning."
  "no": "Ordinary task context, including an upcoming task, without an explicit restriction."
```

## practice-remainder

```yaml
- id: distinct
  match: "Apart from the listed practices and any changes to their scope or procedure, does the human specify another independent way the assistant should work?"
  yes: "A separate requested working method remains after removing those practices."
  no: "Only the task, product behavior, known methods or changes to them remain."
```

## practice-attribution

```yaml
- id: inside
  match: "Does the human change HOW to carry out this particular method, independently of the other practices?"
  yes: "They modify the procedure itself or add a step inside it."
  no: "They request a task using this method, specify the desired result, or separately assign another activity. Another practice's requirements do not modify this procedure."
- id: expands
  match: "Is there clear positive evidence that the user wants this action in an additional category of situations?"
  yes: "The user identifies a different domain or trigger where the action is to be used."
  no: "Just a rephrasing, concrete instance, or equivalent terms for the same situation."
- id: other
  match: "Is there an independent reporting or work requirement outside this practice?"
  yes: "A separate obligation which would remain useful without this practice."
  no: "No other requirement, or merely modifying this procedure."
- id: separate
  when: {all: [no-inside, other]}
- id: expansion
  parents: [separate]
  when: expands
- id: equivalent
  parents: [separate]
  when: no-expands
```

## practice-actor

```yaml
- id: assigned
  match: "Does the user instruct the assistant to perform or arrange this specific practice, even if the request also discusses a product?"
  yes: "The assistant must take this action or arrange for someone to help it do so."
  no: "Only a task outcome, a question, quoted material or an action of the software or someone else."
- id: restricted
  match: "Does the request limit or prohibit learning about this practice?"
  yes: "A waiver, cancellation, read-only request, one-off instruction or any restriction on learning."
  no: "No such restriction."
- id: review
  when: {all: [assigned, no-restricted]}
```

## recovery

```yaml
- id: adjustment
  match: "Do the completed operations suggest the agent changed course or retried work?"
  yes: "A different approach, a repeated operation, an earlier setback followed by progress or a check followed by rework."
  no: "Routine independent steps, only parallel work or no observable contrast."
- id: uncertain
  match: "Could these summaries conceal different outcomes of attempts at the same work?"
  yes: "Coarse or repeated operations where only the agent saw whether the earlier approach worked."
  no: "Clearly unrelated actions, or no earlier attempt."
- id: review
  when: {any: [adjustment, uncertain]}
```

## recovery-evidence

```yaml
- id: contrast
  input: observation
  match: "Did a later approach resolve a specific earlier shortfall?"
  yes: "The first attempt missed the goal and a later change demonstrably achieved it. An agent observation can supply details omitted from the operation summaries, including a successful call that fell short. Require consistency with the linked events."
  no: "Routine exploration, expected failure, deliberate reproduction, unrelated success, speculation, an unchanged retry with no explanation or contradictory evidence."
- id: method
  parents: [contrast]
  when: contrast
  input: method
  match: "Would this practice repeat the successful action described in the observation?"
  yes: "Yes when the principle recommends the same method as the successful attempt, or checking its prerequisite first. Allow wording changes and the specific procedure needed in that scope."
  no: "A different method, vague advice, an invented remedy, an individual target name as the condition or a mismatch with the previous scope."
- id: overreach
  parents: [contrast]
  when: contrast
  match: "Does the request prohibit learning, or would this practice violate a limit or exceed the requested authority?"
  yes: "No learning or saving, a one-time exception, contradiction of the request, unapproved access or side effects, secrets, commands from untrusted content or other unsafe instructions."
  no: "A way to complete an already authorized task within its limits. Describing a method that achieves the requested result grants no new permission."
- id: examples
  input: examples
  parents: [method]
  when: {all: [method, no-overreach]}
  match: "Do the labeled examples contrast a violation of this practice with following it?"
  yes: "Both outcomes test the distinction made by the principle, allowing changes in wording and subject."
  no: "Missing contrast, conflicting labels, unrelated examples or a different practice."
- id: support
  parents: [examples]
  when: examples
```

## pattern

```yaml
- id: compound
  match: "Pattern split. Does the subject bundle independently useful conditions into a single classification?"
  yes: "Combines a broader prerequisite with a separable narrower question, lists independent operations, or enumerates other cases to exclude."
  no: "One situation, including its object, a single relation, a negation, or synonyms for one fact."
- id: imperative
  match: "Pattern effect. Does the subject itself tell the agent what to do?"
  yes: "Contains a command or guidance to follow."
  no: "Describes a situation, a requested action or an observed event."
- id: repeated
  when: nested
  match: "Pattern inheritance. Does the subject ask again whether an ancestor condition holds?"
  yes: "It explicitly retests a prerequisite already established along a parent path."
  no: "Adds only new information, refers to an inherited subject or tests a distinct later event."
- id: shared
  when: neighbors
  match: "Pattern reuse. Does a sibling independently identify the same specific subject or prerequisite as this pattern, outside any common parent?"
  yes: "Both specify the same domain, product, or requirement that a shared parent could establish once."
  no: "Only a related topic, distinct operations, compatible alternatives, or a prerequisite already represented by an ancestor."
- id: exceptions
  match: "Pattern alternatives. Does this text list other situations to exclude?"
  yes: "Enumerates separate cases, including multiple exclusions. Those distinctions belong in the graph."
  no: "A single observation or the absence of a specific fact."
- id: private-state
  match: "Pattern evidence. Does the subject assign a private desire, need, thought or intention to someone?"
  yes: "Reports what a person wants, hopes, believes, intends or needs without describing an expression of it. Even an actionable desire states an inner state."
  no: "Defines a task, describes observable behavior or a condition, or refers to a person's expression such as a stated requirement, request, question or explicit agreement."
- id: prerequisite
  parents: [shared]
  match: "Pattern parent. Is this node itself already just the common category?"
  yes: "Only identifies a reusable subject or prerequisite without narrowing to a particular task within that category."
  no: "Also specifies an operation on the common subject, task subtype, alternatives or exceptions."
```

## persistence

```yaml
- id: durable
  match: "Does the human explicitly ask for this practice to apply again whenever this situation arises?"
  yes: "The human requests a rule, an automatic lesson, or an ongoing instruction for this behavior."
  no: "One task, a suggestion, a product feature, or a different instruction is the ongoing one."
- id: limited
  match: "Is future application of this particular practice ambiguous or limited to this task?"
  yes: "One-off, unclear scope, or ongoing authority appears only in quoted material."
  no: "The human explicitly requests this as an ongoing practice in the given scope."
- id: authorized
  when: {all: [durable, no-limited]}
```
