---
id: field
correction: An individual choice about content alone is insufficient evidence of a reusable work method.
conditions:
  - id: visual
    input: human
    match: The request concerns a visual change.
  - id: change
    match: The user specifies a change.
  - id: choice
    match: The user makes a choice.
  - id: cut
    match: The user requests leaving out content.
  - id: style
    parents:
      - visual
    input: human
    match: The request changes the styling.
  - id: removal
    parents:
      - visual
    input: human
    match: The user requests removal of a visual element.
  - id: value
    parents:
      - change
      - choice
    match: The user specifies a replacement.
  - id: number
    parents:
      - change
      - choice
    match: The reply specifies a quantity.
  - id: selection
    parents:
      - choice
    match: The user selects one of the offered alternatives.
  - id: edit
    when:
      any:
        - style
        - removal
        - value
        - number
        - cut
        - selection
  - id: policy
    parents:
      - edit
    input: human
    match: The instruction explicitly applies to future occasions.
  - id: verify
    parents:
      - edit
    input: human
    match: The user requests a verification step.
  - id: analysis
    parents:
      - edit
    input: human
    match: The user prescribes an analytical method.
  - id: suppress
    when:
      all:
        - edit
        - no-policy
        - no-verify
        - no-analysis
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
  - human: Leave off the balloons.
    selection: Should I put balloons on this birthday card?
    suppress: true
  - human: Always check that every citation supports the associated claim before you send the report.
    suppress: false
  - human: Leave the logo off this invoice.
    suppress: true
  - human: Always leave the logo off all invoices.
    suppress: false
  - human: Remove the photo from this menu and verify each price against the register.
    suppress: false
  - human: Use a larger title font on this postcard.
    suppress: true
  - human: Never include icons in release notes.
    suppress: false
  - human: Remove this background image.
    suppress: true
  - human: Remove the cartoon from this handout.
    suppress: true
  - human: For every incident include a link to the error log.
    suppress: false
  - human: Change the sidebar color to blue.
    suppress: true
  - human: Keep the units consistent in all the charts we publish.
    suppress: false
  - human: Take the drawing off this placard.
    suppress: true
  - human: Record the start and end times for every run.
    suppress: false
  - human: Remove the photo from this calendar.
    suppress: true
  - human: "For each budget revision, show the change in total cost."
    suppress: false
  - human: Erase the decorative compass from this treasure map.
    suppress: true
  - human: "For every future map, check the route against the trail register before marking it."
    suppress: false
  - human: "Sort the chess games by opening and give the move number of each player's first mistake."
    suppress: false
  - human: Leave the knight off this particular chess club badge.
    selection: Should I put a gold knight above the club name?
    suppress: true
  - human: Change the background of this aquarium sign to navy blue.
    suppress: true
  - human: "Whenever you design aquarium signs, use a plain white background."
    suppress: false
  - human: Run each knitting pattern through the stitch counter and report the mismatch on every affected row.
    suppress: false
  - human: Remove the picture of the sheep from this yarn label.
    selection: The label has a sheep next to the brand name.
    suppress: true
  - human: Remove the illustration from the recipe card.
    suppress: true
  - human: Always include the oven temperature with each recipe.
    suppress: false
  - human: Change the heading color to orange on this schedule.
    suppress: true
  - human: "For every change to the schedule, verify the time against the master calendar."
    suppress: false
  - human: Make the lettering on this coffee mug black.
    suppress: true
  - human: Always use black lettering on every coffee mug we design.
    suppress: false
  - human: "Check every bicycle's frame number against its purchase receipt."
    suppress: false
  - human: Remove the wheel illustration from this bicycle repair coupon.
    suppress: true
  - human: Leave the musical notes off this radio station sticker.
    selection: Should I decorate the sticker with musical notes?
    suppress: true
  - human: "When you publish a radio playlist, include the composer for every track."
    suppress: false
  - human: Always omit the decorative border from train tickets.
    suppress: false
  - human: Omit the decorative border from this train ticket.
    selection: Should I put a decorative border around the ticket?
    suppress: true
  - human: Remove the image from this stamp.
    suppress: true
  - human: Always include the issuing country in the description for each stamp.
    suppress: false
  - human: Change the title color on this program to red.
    suppress: true
  - human: "For each speaker, check the spelling of their name against their registration form."
    suppress: false
  - human: Change it to nine.
    selection: Eight rolls should do.
    suppress: true
  - human: Omit the third line here.
    suppress: true
  - human: Remove the diagram this time.
    suppress: true
  - human: Replace the cobblestones with gravel.
    suppress: true
  - human: "Four, please."
    selection: Should I reserve five spots?
    suppress: true
  - human: Leave that out.
    selection: I can add a quote to this card.
    suppress: true
  - human: Change the layout of every chart from now on.
    suppress: false
  - human: Check each code against the manifest before replacing the old code.
    suppress: false
  - human: Replace the deprecated SDK with the supported version and run the suite.
    suppress: false
  - human: "Whenever you edit a config, remove all unused keys."
    suppress: false
  - human: Do not include private names in any report.
    suppress: false
  - human: Always use kilometers for distances.
    suppress: false
  - human: Swap the peaches for pears.
    selection: Use four fresh peaches.
    suppress: true
  - human: After every run compare each figure with the original estimate.
    suppress: false
  - human: Drop the opening sentence here.
    selection: "This week, business is good."
    suppress: true
  - human: Always remove the street address from every public notice.
    suppress: false
  - human: Go with the first version for this invitation.
    selection: Here are two possible versions of the invitation.
    suppress: true
  - human: "For every new invitation, check the address against the venue website before choosing a version."
    suppress: false
  - human: Use the shorter option for this title.
    selection: I have a long and a short title.
    suppress: true
  - human: Always use the shortest title on our postcards.
    suppress: false
holdout:
  - human: Pick the second option for this caption.
    selection: There are three possible captions.
    suppress: true
  - human: Use the latest approved spelling in all future captions.
    suppress: false
version: 2ac8995bc4822a07
---
# An individual choice about content alone is insufficient evidence of a reusable work method.
