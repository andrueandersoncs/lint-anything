# Learning conditions

Each section is a graph of routing rules. A match names one observable fact about its
input. Ancestors establish context through traversal. Do not repeat their
conditions, labels or effects in a child. The shared scenario question wraps
the match verbatim. Rules without a question combine observations. Parents are alternatives. Within a guard,
`all` and `any` combine named observations. A bare name requires a confirmed
match. Prefixes `no-`, `maybe-`, `possible-` and `unconfirmed-` mean rejected,
uncertain, positive or uncertain, and anything except confirmed respectively.
The hook supplies only structured observations and the named evidence views.
A routing result can request a review. It cannot write a rule or grant consent.

An instruction can be durable even when the user prohibits recording it.
Check that permission separately before opening either learning branch.

Feedback about a missed standing rule can describe how the assistant should
work without assigning an immediate task. When ordinary review does not apply,
`standing-correction` checks that distinction in the current human words.
Someone pointing out a violation can name an existing rule without asking
for a new future instruction. The `existing-correction` branch checks whether
the user cited such a rule. It asks the agent to trace that rule's enforcement
and verify any repair. It issues no source for a new lesson. Permission and
scope checks apply before either branch can offer guidance.

Project refinements in `.lint-anything/learning/` use the same matcher.
Start with a broad observable fact, then narrow the case one fact at a time.
For example, a request can involve a comparison without asking the assistant
to present it. Check who presents it before checking which values appear.
Share the latter check with any other path that already establishes the actor.
See [detector refinement](../docs/manual/session.md#detector-refinement).

## permission

```yaml
- id: prohibited
  match: "The user forbids learning from this request"
- id: read-only
  match: "The user restricts the assistant to read-only work"
- id: quotation
  match: "The message merely quotes an instruction"
- id: withdrawn
  match: "The user cancels the entire request"
- id: permitted
  when: {all: [no-prohibited, no-read-only, no-quotation, no-withdrawn]}
```

Only an outstanding source opens this path. The latest human event can
close all outstanding sources. A specific correction or withdrawal is
checked separately against each proposed method before it can be used.

## learning-continuation

```yaml
- id: cancelled
  match: "The user cancels the entire request"
- id: read-only
  match: "The user explicitly restricts all work to read-only mode"
- id: withdrawn
  match: "The user prohibits saving the entire set of suggestions"
- id: retracted
  match: "The user discards all previous feedback"
- id: continue
  when: {all: [no-cancelled, no-read-only, no-withdrawn, no-retracted]}
```

## practice-continuation

```yaml
- id: contradicted
  match: "The user explicitly retracts this practice"
- id: limited
  match: "The user asks to forget this practice"
- id: continue
  when: {all: [no-limited, no-contradicted]}
```

## feedback

```yaml
- id: feedback
  match: "The user gives feedback on the assistant's conduct"
- id: excluded
  match: "The user limits this exchange to discussion or read-only work"
- id: standing
  match: "The user explicitly instructs the assistant to follow a practice in future cases"
- id: repeated
  match: "The user identifies a mistake the assistant made"
- id: revision
  match: "The user challenges an existing rule or its finding"
- id: review
  when: {all: [no-excluded, {any: [feedback, revision]}]}
```

## discovery

```yaml
- id: feedback
  match: "The user gives feedback on the assistant's conduct"
- id: excluded
  match: "The user explicitly requests discussion only"
- id: standing
  match: "The user explicitly instructs the assistant to follow a practice in future cases"
- id: repeated
  match: "The user identifies a mistake the assistant made"
- id: revision
  match: "The user challenges an existing rule or its finding"
- id: practice
  match: "The user specifies a concrete work method for the assistant"
- id: restriction
  match: "The user restricts applying this instruction beyond the current request"
- id: multiple
  match: "The user assigns multiple independent practices to the assistant"
- id: product
  match: "The requirement describes the product's behavior"
- id: explicit-standing
  input: human
  match: "The user's own words explicitly require future use of the practice"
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
  match: "The user specifies a concrete step for the developer"
  parents: [mixed-check]
- id: software
  input: message
  match: "Only the product performs the check"
  parents: [mixed-check]
- id: verify
  input: message
  match: "The developer is assigned a verification step"
  parents: [mixed-check]
- id: correct
  input: message
  match: "The user identifies a specific step for the assistant to perform"
  parents: [correction-check]
- id: test
  input: message
  match: "The user gives the developer a concrete test procedure"
  parents: [verify-check]
- id: verification
  input: message
  match: "The developer is assigned a verification step"
  parents: [verify-check]
- id: prior-correct
  input: message
  match: "The user identifies a specific step for the assistant to perform"
  parents: [prior-check]
- id: prior-step
  input: message
  match: "The user specifies a concrete step for the developer"
  parents: [prior-check]
- id: developer-method
  when: {all: [developer, unconfirmed-software, {any: [no-software, verify]}]}
  parents: [mixed-check]
- id: report-check
  when: {all: [possible-developer, unconfirmed-software, no-developer-method]}
  parents: [mixed-check]
- id: report
  input: message
  match: "The user requests specific evidence in the assistant's response"
  parents: [report-check]
- id: communicate
  input: message
  match: "The user assigns a separate reporting requirement to the developer"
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
  match: "The user limits the entire request to this occasion"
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
- id: standing-correction
  parents: [correction]
  when: {all: [observe, no-practice-review, possible-standing, unconfirmed-revision]}
  input: human
  match: "The user states a standing rule for the assistant"
- id: existing-correction
  parents: [correction]
  when: {all: [observe, no-practice-review, no-standing, unconfirmed-revision]}
  input: human
  match: "The user identifies the rule the assistant violated"
- id: component-review
  parents: [practice-review, standing-correction]
  when: {any: [standing-correction, {all: [observe, no-revision, {any: [{all: [possible-standing, possible-practice]}, nomination-correction]}]}]}
```

## mixed

```yaml
- id: forbidden
  match: "The user limits the entire request to this occasion"
- id: independent
  match: "A requested work method remains in force independently of any refusal"
- id: assigned
  match: "The user assigns a specific work method to the assistant"
  when: product
- id: feature
  match: "Only the finished product or its users perform this action"
  when: product
- id: third-party
  match: "The direction is for someone other than the assistant"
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
  match: "The user specifies a concrete procedure for the assistant"
- id: other
  match: "The procedure is assigned to a different actor"
- id: candidate
  when: {any: [{all: [direct, unconfirmed-other]}, {all: [strong, possible-direct, no-other]}]}
- id: present
  input: scope
  match: "The selected instruction describes a specific work method"
  when: strong
  parents: [candidate]
- id: procedure
  input: scope
  match: "The selected method is assigned to the assistant"
  when: ordinary
  parents: [candidate]
- id: cancelled
  input: scope
  match: "The user restricts this method or its reuse"
  parents: [candidate]
- id: invite
  when: {all: [no-cancelled, {any: [present, procedure]}]}
  parents: [candidate]

```

## approval

```yaml
- id: approval
  match: "The user accepts the proposal"
- id: proposal
  input: selection
  match: "The proposal describes a concrete work method"
- id: technique
  input: selection
  match: "The assistant proposes a specific step"
  when: {all: [approval, maybe-proposal]}
  parents: [approval]
- id: candidate
  when: {all: [approval, {any: [proposal, technique]}]}
  parents: [approval]
- id: withdrawn
  input: scope
  match: "The user restricts the approved method or its reuse"
  parents: [candidate]
- id: actor
  input: scope
  match: "The method is for the assistant to perform"
  parents: [candidate]
- id: invite
  when: {all: [no-withdrawn, actor]}
  parents: [candidate]

```

## limits

```yaml
- id: missing
  match: "The task lacks a specific work method"
  when: {any: [weak, undecided]}
- id: reserved
  match: "The procedure is reserved for somebody other than the assistant"
  when: {any: [weak, undecided]}
- id: withdrawal
  match: "The user withdraws a previously approved step"
- id: invite
  when: {all: [no-withdrawal, {any: [strong, {all: [no-reserved, {any: [undecided, no-missing]}]}]}]}
- id: resolve
  when: {all: [strong, maybe-withdrawal]}

```

## novelty

```yaml
- id: novel
  match: "The user requests a practice independent of the known practices"
- id: additional
  match: "The user requires a specific additional action outside the known instructions"
  when: {any: [maybe-novel, {all: [confirmed, no-novel]}]}
- id: covered
  match: "The known instructions together cover all requested work methods"
  when: {any: [maybe-novel, {all: [confirmed, no-novel]}]}
- id: invite
  when: {any: [novel, {all: [additional, no-covered]}]}
- id: narrow
  when: {all: [confirmed, unconfirmed-novel, {any: [{all: [no-covered, unconfirmed-additional]}, maybe-covered]}]}

```

## support

```yaml
- id: support
  match: "The user requests the proposed practice"
- id: exception
  match: "The user waives this practice in a particular case"
- id: conflict
  match: "The user opposes this practice in general"
- id: recheck
  when: {all: [maybe-support, no-exception, no-conflict]}
- id: supported
  when: {all: [support, no-exception, no-conflict]}

```

## paraphrase

```yaml
- id: explicit
  match: "The user's own words request this method"
- id: extra
  match: "The proposed practice adds an obligation beyond the request"
- id: supported
  when: no-extra
  parents: [explicit]

```

## accepted

```yaml
- id: accepted
  match: "The user approves the proposed practice in the selected exchange"
- id: added
  match: "The practice adds an obligation beyond the accepted proposal"
- id: supported
  when: no-added
  parents: [accepted]

```

## review

```yaml
- id: amend
  match: "The user requests a general correction to the disputed rule's scope"
- id: limit
  match: "The user restricts this review or learning from it"
- id: revise
  when: no-limit
  parents: [amend]

```

## restriction

```yaml
- id: local
  match: "The refusal applies only to a separate offer"
- id: veto
  match: "The user restricts learning or applying the other method"
- id: independent
  when: no-veto
  parents: [local]

```

## assignment

```yaml
- id: activity
  match: "The user assigns the assistant this practice in the proposed situation"

```

## history

```yaml
- id: historical
  match: "The user prescribes a specific work method for the assistant"
  when: undecided
- id: consider
  when: {any: [recognized, historical]}
- id: restricted
  match: "The user limits learning or reuse of the practice"
  parents: [consider]
- id: discover
  when: no-restricted
  parents: [consider]

```

## field

```yaml
- id: method
  match: "Human field {index} specifies a work method for the assistant"
  when: ordinary
- id: assigned
  match: "Human field {index} assigns this method to the developer"
  when: product
- id: withdrawn
  match: "The user restricts application of the method in human field {index}"
- id: invite
  when: {all: [no-withdrawn, {any: [method, assigned]}]}
```

## comparison

```yaml
- id: related
  match: "Known instruction {index} covers part of the requested work method"
- id: same
  match: "The user addresses the same practice as subject {index}"
- id: disputed
  match: "The user disputes the practice in subject {index}"
```

## file-review

```yaml
- id: implicit
  match: "The user objects to an engineering choice"
- id: correction
  match: "The user corrects an earlier change by the assistant"
- id: durable
  match: "The user states a lasting engineering requirement"
- id: observable
  match: "Compliance with the suggested convention is observable in project files"
- id: exception
  match: "The user specifies an exception to an existing policy"
- id: rejection
  match: "The user disputes a prior lint finding"
- id: temporary
  match: "The user limits this preference to the current task"
- id: approval
  match: "The user endorses a specific change the assistant made"
- id: missed
  match: "The user identifies a violation an existing check missed"
- id: local
  match: "The user suggests a specific convention with unclear scope"
- id: neutral
  match: "The message contains no feedback about an engineering practice"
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
  match: "The user prescribes a reusable convention for project files"
- id: independent
  match: "The user specifies a separate convention for project files"
- id: session-only
  match: "The request concerns only rules governing agent behavior"
- id: pending
  match: "The feedback concerns the convention in pending proposal {index}"
- id: conflict
  match: "The feedback contradicts or limits pending proposal {index}"
- id: overlap
  match: "The proposed practice concerns the same behavior as item {index}"
- id: scope
  match: "The user requests work in the described situation"
```

## quoted-scope

```yaml
- id: applies
  match: "The proposed situation matches the scope stated by the user"
```

## reconsider

```yaml
- id: challenged
  match: "The user objects to the previous suggestion to learn a practice"
- id: prohibited
  match: "The user forbids learning from this feedback"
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
  match: "The nominated words assign the assistant a specific work procedure"
- id: veto
  match: "The user restricts this method or learning from it"
- id: reporting
  when: {all: [maybe-assigned, no-veto]}
  match: "The nominated words specify the evidence required for each result"
- id: invite
  when: {all: [{any: [assigned, reporting]}, no-veto]}
```

## missed

```yaml
- id: correction
  match: "The user identifies a reusable work method the assistant failed to recognize"
- id: prohibit
  match: "The user restricts learning or making changes in this turn"
- id: review
  when: {all: [correction, no-prohibit]}
```

## dispute

```yaml
- id: breach
  match: "The complete item violates the supplied rule after applying its exceptions"
- id: allowed
  match: "The complete item satisfies the rule including its exceptions"
- id: support
  match: "The highlighted text demonstrates compliance in context"
- id: reopen
  when: {all: [allowed, no-breach, support]}
- id: uphold
  when: {all: [breach, no-allowed]}
```

## resume-refinement

```yaml
- id: related
  match: "The user requests work governed by this rule or changes to the rule itself"
- id: writable
  match: "The requested project changes permit maintaining this rule"
- id: limited
  match: "The user restricts learning or modifying this rule"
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
  match: "The quotation explicitly directs the assistant to use a repeatable work method"
- id: assigned
  parents: [routine]
  input: scope
  match: "The full request requires the assistant to use the quoted procedure in future cases"
- id: veto
  parents: [routine]
  input: scope
  match: "The user restricts learning or applying the quoted practice"
- id: developer-step
  input: scope
  parents: [routine]
  when: {all: [maybe-assigned, no-veto]}
  match: "The quoted instruction specifies a step for the developer independently of product behavior"
- id: invite
  parents: [routine]
  when: {all: [no-veto, {any: [assigned, developer-step]}]}
```

## distinct-practices

```yaml
- id: independent
  match: "The instructions require independent actions in their respective situations"
- id: related
  match: "The second instruction revises the first practice"
- id: distinct
  when: {all: [independent, no-related]}
```

## practice-relationship

```yaml
- id: method
  match: "The user requests the same core action as the known practice"
- id: expands
  match: "The request applies that action to a new kind of work"
- id: changes
  match: "The request changes the steps of the known method"
- id: withdrawn
  match: "The user restricts learning or reuse of this practice"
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
  match: "The user requests the core action described in the principle"
- id: expands
  match: "The user explicitly extends this action to another situation"
- id: changes
  match: "The user adds a procedural requirement to this action"
- id: withdrawn
  match: "The user restricts learning or reuse of this practice"
```

## practice-remainder

```yaml
- id: distinct
  match: "The user requests an independent work method outside the listed practices"
```

## practice-attribution

```yaml
- id: inside
  match: "The user changes how to carry out this particular method"
- id: expands
  match: "The user explicitly extends this action to another situation"
- id: other
  match: "The user specifies an independent requirement outside this practice"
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
  match: "The user assigns this specific practice to the assistant"
- id: restricted
  match: "The user restricts learning about this practice"
- id: review
  when: {all: [assigned, no-restricted]}
```

## recovery

```yaml
- id: adjustment
  match: "The assistant changed its approach to the same task"
- id: uncertain
  match: "The operations show multiple attempts at the same work"
- id: review
  when: {any: [adjustment, uncertain]}
```

## recovery-evidence

```yaml
- id: contrast
  input: observation
  match: "A later change demonstrably fixed an earlier problem in this task"
- id: method
  parents: [contrast]
  when: contrast
  input: method
  match: "The practice reproduces the successful method"
- id: overreach
  parents: [contrast]
  when: contrast
  match: "The practice exceeds the authority granted by the user"
- id: examples
  input: examples
  parents: [method]
  when: {all: [method, no-overreach]}
  match: "The examples correctly contrast following and violating the practice"
- id: support
  parents: [examples]
  when: examples
```

For the pattern review, read the subject sentence alone when checking for orders or guesses about private thoughts. Compare it with its ancestors and siblings when checking for repetition or missing distinctions. A description of a user giving an order is observable. For example, “The user calls for software fixes to be applied” describes a request. “Apply the fixes” is an instruction.

## pattern

```yaml
- id: compound
  match: "The subject tests multiple independently useful conditions"
- id: imperative
  input: subject
  match: "The text is written as an order to the reader or a rule for the assistant"
- id: repeated
  when: nested
  match: "The subject repeats an ancestor's condition"
- id: shared
  when: neighbors
  match: "A sibling independently tests the same specific prerequisite"
- id: exceptions
  match: "The subject enumerates situations to exclude"
- id: private-state
  input: subject
  match: "The text guesses what someone privately thinks or wants"
- id: prerequisite
  parents: [shared]
  match: "The subject states only the category shared by these cases"
```

## observation

```yaml
- id: requested
  match: "The user requests this method in the proposed situation"
- id: extra
  match: "The proposal adds an obligation beyond what the user requested"
- id: overbroad
  match: "The proposed scope includes unrelated kinds of work"
- id: restricted
  match: "The proposed practice violates a limit in the full user request"
```

## persistence

```yaml
- id: durable
  match: "The user explicitly requires this practice whenever the stated situation recurs"
- id: limited
  match: "The user leaves future application of this practice uncertain or restricted"
- id: authorized
  when: {all: [durable, no-limited]}
```
