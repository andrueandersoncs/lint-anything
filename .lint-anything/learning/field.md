---
id: field
correction: A local choice about the current deliverable is insufficient evidence of a reusable practice.
conditions:
  - id: local
    match: Is the human only choosing a detail of the item being made right now?
    "yes": "A local content or styling choice like leaving out a decorative detail, swapping an ingredient or changing the color. The comment only changes this item."
    "no": "A procedure, test, measurement, comparison or instruction for how to communicate results. Any general policy, standing preference, or rule for future tasks. Reject even if worded negatively."
  - id: content
    parents:
      - local
    match: Is the human picking a content detail rather than directing a process?
    "yes": "This is a local content choice, edit, or rejection of one option, with no procedural instruction."
    "no": "Any comparison, analysis, verification or reporting procedure, including instructions to group data or present results. A standing preference."
  - id: suppress
    parents:
      - content
    match: Is this just an individual edit to a particular item? Exclude instructions that organize information or specify how to work.
    "yes": "The human picks a specific detail to omit, add, resize or replace in this one item. Includes declining an optional embellishment or shortening this piece."
    "no": "There is a method or convention. For example grouping or comparing items, structuring a report by category, listing particular evidence per entry, using a table with specified fields, or a policy for future work."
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
version: 44d87d3de84e0abb
---
# A local choice about the current deliverable is insufficient evidence of a reusable practice.
