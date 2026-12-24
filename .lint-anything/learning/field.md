---
id: field
correction: A local choice about the current deliverable is insufficient evidence of a reusable practice.
conditions:
  - id: local
    match: "The user limits the requested change to the current item"
  - id: content
    parents:
      - local
    match: "The choice concerns the item's content or appearance"
  - id: suppress
    parents:
      - content
    match: "The edit leaves the work method unchanged"
examples:
  - human: Leave out the clip art.
    selection: I could put a drawing at the top of this flyer.
    suppress: true
  - human: "Don't use averages to compare these samples. Show each percentile."
    suppress: false
  - human: Make the header green instead.
    suppress: true
  - human: Always omit decorative icons from release notes.
    suppress: false
  - human: Group each finding by component and include the source ticket in parentheses after each entry.
    suppress: false
  - human: Use one row per person with a column for availability.
    suppress: false
  - human: Take the illustration out of this poster.
    suppress: true
  - human: Compare each item with its original and highlight the changes in a second column.
    suppress: false
  - human: Drop that last photo from this brochure.
    suppress: true
  - human: Use the same time interval for both groups and include their sample sizes.
    suppress: false
  - human: Remove the fireworks from the invitation.
    suppress: true
  - human: Test the plugin on both platforms and attach the console output for each.
    suppress: false
holdout:
  - human: Leave off the balloons.
    selection: Should I put balloons on this birthday card?
    suppress: true
  - human: Always check that every citation supports the associated claim before you send the report.
    suppress: false
version: 20cbb4e0478955cd
---
# A local choice about the current deliverable is insufficient evidence of a reusable practice.
