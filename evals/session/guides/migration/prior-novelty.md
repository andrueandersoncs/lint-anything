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
  when: maybe-novel
- id: covered
  match: "Do the known instructions together already cover all of the human's directions for how to perform the work?"
  yes: "All requested methods are covered, including paraphrases and more specific examples, or no method is requested."
  no: "At least one specific action by the developer is outside what the known methods require."
  when: maybe-novel
- id: invite
  when: {any: [novel, {all: [additional, no-covered]}]}
- id: narrow
  when: {all: [confirmed, maybe-novel, {any: [{all: [no-covered, unconfirmed-additional]}, {all: [additional, maybe-covered]}]}]}

```
