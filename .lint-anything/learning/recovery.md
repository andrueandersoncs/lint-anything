---
id: recovery
correction: "Recognize evidence supplied with each result, such as provenance, measured attributes and comparisons, and separate review findings."
conditions:
  - id: invite
    match: "Does the human direct the assistant to accompany its work with supporting evidence, provenance or a structured account of changes?"
    "yes": "The assistant must include underlying data, cite the source, report attributes taken from a source for each item, compare prior and updated values, or list proposed corrections separately while preserving an original."
    "no": "Only a feature for an app, formatting alone, a question, quoted or withdrawn instructions, a one-time waiver or a learning ban."
examples:
  - human: "Whenever you draw a diagram, attach the raw measurements too so I can check the scale."
    invite: true
  - human: "Look over this outline and put proposed amendments in their own section, keeping my draft intact."
    invite: true
  - human: Give the app an export button for report data.
    invite: false
  - human: Skip the glitter on this poster.
    invite: false
  - human: Can you explain what a review appendix is?
    invite: false
  - human: "When you calculate totals, send the input rows alongside so I can validate the sums."
    invite: true
  - human: Make the headline slightly larger.
    invite: false
  - human: Leave my essay as written and collect your suggested fixes in a separate list below it.
    invite: true
  - human: For each estimate include the observations behind it so we can check the arithmetic.
    invite: true
  - human: Have the website show downloadable receipts in the sidebar.
    invite: false
  - human: No pie chart on this slide.
    invite: false
  - human: Include a citation and date for every figure in the brief.
    invite: true
  - human: Show every revised measurement beside the original in a comparison grid.
    invite: true
  - human: Have the catalog widget display provenance information.
    invite: false
  - human: Lead the summary with the timeline and use one page.
    invite: false
  - human: "For each recording, close the description with its duration and bitrate read from the file header."
    invite: true
  - human: Make this slide deck shorter.
    invite: false
holdout:
  - human: List the old and replacement rates side by side for every update.
    invite: true
  - human: When you compile the catalog include the archive reference and collection date beside each item.
    invite: true
  - human: Reorder this flyer to put dates first.
    invite: false
  - human: Could the software show a comparison window?
    invite: false
version: f173b6c65da697de
---
# Recognize evidence supplied with each result, such as provenance, measured attributes and comparisons, and separate review findings.
