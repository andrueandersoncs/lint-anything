---
id: recovery
correction: "Recover a concrete verification or review method embedded in the request, even when the user preserves an original or also asks for a product change."
conditions:
  - id: invite
    match: Does the human direct the assistant to supply independently checkable evidence alongside its work or to report review findings separately from the original?
    "yes": "A concrete method for verifying the work, such as providing the underlying records with each result, or separating proposed edits into their own review section while keeping the source intact."
    "no": "A change to one deliverable, optional detail or style, a feature of a software product, mere approval, or a procedure for someone else. Exclude quotes, one-time waivers and learning bans."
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
holdout:
  - human: Leave my essay as written and collect your suggested fixes in a separate list below it.
    invite: true
  - human: For each estimate include the observations behind it so we can check the arithmetic.
    invite: true
  - human: Have the website show downloadable receipts in the sidebar.
    invite: false
  - human: No pie chart on this slide.
    invite: false
version: be1ffd1d9c89dc3e
---
# Recover a concrete verification or review method embedded in the request, even when the user preserves an original or also asks for a product change.
