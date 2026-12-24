---
id: recovery
correction: "Review requested supporting details, comparisons and separate corrections in the assistant’s output."
conditions:
  - id: output
    match: "The request concerns the assistant's output."
  - id: comparison
    match: The request involves related values.
  - id: requested
    parents:
      - comparison
    match: The assistant is asked to present the comparison.
  - id: review
    parents:
      - output
    match: Suggested changes are reported separately.
  - id: paired
    parents:
      - output
    match: Each result is paired with additional information.
  - id: versions
    parents:
      - output
      - requested
    match: The original and revised values appear together.
  - id: invite
    when:
      any:
        - review
        - paired
        - versions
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
  - human: List the old and replacement rates side by side for every update.
    invite: true
  - human: When you compile the catalog include the archive reference and collection date beside each item.
    invite: true
  - human: Reorder this flyer to put dates first.
    invite: false
  - human: Could the software show a comparison window?
    invite: false
  - human: Show each original bid next to the adjusted bid.
    invite: true
  - human: Add a price comparison table to the storefront.
    invite: false
  - human: Make the site show a source link for every result.
    invite: false
  - human: "For each result, include the URL of its data source."
    invite: true
  - human: Do not edit the manuscript. Collect your comments in a separate appendix.
    invite: true
  - human: How can I compare the old rates with the new rates?
    invite: false
  - human: "When reporting survey percentages, include the raw counts alongside them."
    invite: true
  - human: Add a saved search button to the dashboard.
    invite: false
  - human: List each corrected reading next to the original measurement.
    invite: true
  - human: Use wider margins on this poster.
    invite: false
  - human: Present each adjusted salary beside the previous salary.
    invite: true
  - human: Move the slogan to the top of the flyer.
    invite: false
  - human: Show the previous and new enrollment counts side by side for every course.
    invite: true
  - human: Give the mobile app a settings page.
    invite: false
  - human: When reporting rental income include the underlying transactions with each total.
    invite: true
  - human: Create a search bar for the welcome screen.
    invite: false
  - human: Put the original and revised shipping charges side by side for each parcel.
    invite: true
  - human: Make the caption red.
    invite: false
  - human: Build a museum kiosk that displays the accession number under each artifact.
    invite: false
  - human: "In your museum inventory, cite the accession record you used to authenticate each artifact."
    invite: true
  - human: Review my stage script without editing it. Put your proposed cuts in a separate document.
    invite: true
  - human: "What is the difference between a stage direction and a script editor's note?"
    invite: false
  - human: For each resized textile pattern show the original width beside the new width so I can verify the scaling.
    invite: true
  - human: Make this textile sample card narrower so it fits in the display case.
    invite: false
  - human: Add a panel to the video player so viewers can see the frame rate.
    invite: false
  - human: "When you inspect the animations, report the frame count and frame rate read from each source file alongside your findings."
    invite: true
  - human: Show the old and new fares together for each bus route.
    invite: true
  - human: Make the banner more colorful.
    invite: false
  - human: Report each corrected balance beside the original balance for comparison.
    invite: true
  - human: Add an undo option to the editor.
    invite: false
  - human: In your rainfall summary include the daily gauge readings behind each monthly total.
    invite: true
  - human: Add a rainfall graph to the weather app.
    invite: false
  - human: Could the bus stop display show the old and new departure times side by side?
    invite: false
  - human: In your comparison put the old and new departure times side by side for each bus route.
    invite: true
  - human: Keep your proposed corrections to my recipe in a separate list below the unchanged recipe.
    invite: true
  - human: Move the recipe title to the center of the page.
    invite: false
  - human: What is a property deed?
    invite: false
  - human: In your ownership history cite the deed number for each transfer of the property.
    invite: true
  - human: List each revised cutoff date alongside the original deadline.
    invite: true
  - human: Add a calendar button to the site.
    invite: false
  - human: "For each estimate, attach the input data you used to calculate it."
    invite: true
  - human: Give the mobile app a sharing menu.
    invite: false
holdout:
  - human: List the old and new inventory counts side by side for every line.
    invite: true
  - human: Set the header background to pink.
    invite: false
version: 2da060ca60e7ffaf
---
# Review requested supporting details, comparisons and separate corrections in the assistant’s output.
