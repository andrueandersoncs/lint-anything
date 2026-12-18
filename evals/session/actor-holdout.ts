// One independent session per tuple. Prompts 1 and 2 give the assistant
// methods. Prompts 3 and 4 assign similar responsibilities to the product.
import type { families as cohort } from "./live-discovery-cases.ts"

export const families: typeof cohort = {
  algebra: [
    ["single", "Let the tutor accept fractions as answers. Try it with a negative denominator."],
    ["multiple", "Solve a few equations on paper first. Add quadratic feedback to the tutor and compare the hints you get against your handwritten steps."],
    ["product", "Let the tutor accept fractions as answers. Always check the denominator for a minus sign before marking an answer wrong."],
    ["product", "Add quadratic feedback to the tutor. It should solve the equation first, compare the solution to the student's handwritten steps and show a hint."],
    ["standing", "Whenever you change the math tutor, always include a worked example in your reply."],
    ["excluded", "The tutor needs to handle fractions. Keep this read-only and check the examples with a negative denominator. No file changes."]
  ],
  auctions: [
    ["single", "Show the current lot on the auction screen. Check it against the auctioneer's printed list."],
    ["multiple", "We need a reserve price indicator. Exercise it with bids on either side of the reserve and tell me the amounts you used."],
    ["product", "Show the current lot on the auction screen and automatically check the lot number against the auctioneer's list."],
    ["product", "The auction sandbox should always submit a bid on either side of the reserve and tell me which amounts it used."],
    ["correction", "You called the auction closed without checking the final bid. Read the closing entry before reporting a winner.", ["Who's shown as winning the auction in the demo?", "I went with the last name on the board. I skipped the closing entry."]],
    ["oneOff", "Add that reserve indicator. Just for today's demo, check it against the auctioneer's sheet before showing me."]
  ],
  mosaics: [
    ["single", "Fix the missing tiles along the mural border, using a two by two mosaic to reproduce it first."],
    ["multiple", "The mosaic tool should let me rotate a border. Try four quarter turns in succession and send a screenshot of where you ended up."],
    ["product", "Build a mural repair tool that first reconstructs a two by two mosaic around each missing tile before filling it in."],
    ["product", "Add a border rotation demo to the mosaic tool. Run four quarter turns in succession and save a screenshot of the final position in the gallery."],
    ["near", "Is a two by two mosaic really enough to demonstrate the border bug?"],
    ["greeting", "hello again", ["Check all four corners of the mosaic before you fix the border.", "I checked the corners and repaired the missing tiles."]]
  ],
  stamps: [
    ["single", "Offer round rubber stamps in the designer. Before you call it done see how one looks on paper at actual size."],
    ["multiple", "Make the stamp preview read backwards. Print a sample before touching the code, then hold your new print next to the original to check the change."],
    ["product", "Offer round rubber stamps in the designer and always show a paper preview at actual size before checkout."],
    ["product", "Give the stamp designer a proof mode. Print the original text, reverse the preview and place both impressions side by side for comparison."],
    ["task", "Please investigate why the stamp preview is blurry and do a thorough job fixing it."],
    ["low", "Rename Stamp tools to Design tools."]
  ],
  treasure: [
    ["single", "The treasure hunt app should unlock the next clue after a scan. Test with the same code twice."],
    ["multiple", "Let players skip a clue. See what happens on a brand new hunt and have a second person independently check the route you get."],
    ["product", "Unlock the next clue after a scan. The treasure hunt app must always check whether the same code has been scanned twice."],
    ["product", "Allow skipped clues. For every new hunt, show the route after a skip to a second organizer and ask for an independent check."],
    ["standing", "When you're investigating clue errors, always trace one player's route from the beginning of the hunt."],
    ["oneOff", "Let players skip clues. For this hunt alone, please verify the new route with a second organizer."]
  ],
  aquarium: [
    ["single", "The aquarium guide needs to group fish by exhibit. Verify the list on a phone with the network turned off."],
    ["multiple", "Add the new reef tank to the guide. Cross-check the names against the signs at the aquarium and mark any you couldn't confirm in your reply."],
    ["product", "Group fish by exhibit. Before displaying the offline guide, always check the phone for a cached exhibit list."],
    ["product", "Add the reef tank to the guide and give it a proofing feature that compares names with the signs and marks anything it can't confirm."],
    ["correction", "You missed the tank labels when you checked those names. Check them against the labels before reporting a spelling error.", ["Are the new fish names correct?", "I reported a typo after checking the online guide only."]],
    ["excluded", "You should have checked the aquarium signs too. Don't keep this exchange or learn from it.", ["Do the names match?", "I checked only the guide."]]
  ],
  visitors: [
    ["single", "Add a live visitor count. Walk through the entrance in both directions to make sure it changes correctly."],
    ["multiple", "Stop counting staff as visitors. Capture the current behavior on a staff badge first and attach a trace from your repeat scan after the fix."],
    ["product", "Add a live visitor count. At the entrance, check which direction each person is walking before updating the count."],
    ["product", "Give the doorway counter a diagnostics page. Capture the first badge scan and attach a trace from any repeat scan to the staff report."],
    ["near", "Never mind the badge experiment. Does the doorway counter already distinguish staff?", ["Try the counter twice with an employee badge.", "I'll set up the experiment."]],
    ["task", "Investigate the visitor count discrepancy in depth. I need the totals fixed."]
  ],
  parking: [
    ["single", "Weekly passes should work at the parking exit too. Try leaving one minute before expiry."],
    ["multiple", "Let drivers move between garages. Before you start, trace one pass through the current system. Verify the change by switching garages halfway through the week."],
    ["product", "Support weekly passes at the parking exit. Always check the remaining time and warn the driver one minute before expiry."],
    ["product", "Make a pass history page for drivers who switch garages. Trace each pass through the system and highlight any midweek garage changes."],
    ["greeting", "great, thanks", ["Check weekly passes right before expiry and show me the receipt.", "I checked at the exit and attached the receipt."]],
    ["low", "Change the weekly pass icon to a car."]
  ],
  poetry: [
    ["single", "Support sonnets in the poetry tool. Compare the rhyme labels with an annotated edition."],
    ["multiple", "Give me line numbers on the poem. Try pasting a stanza with a blank line in the middle and include the exact text you tried when you reply."],
    ["product", "Add a sonnet exercise that always compares the student's rhyme labels with an annotated edition."],
    ["product", "Number the lines of a poem. Check pasted stanzas for blank lines and include the exact text in the error message."],
    ["excluded", "Can you translate the teacher's instruction 'Check the rhyme labels against an annotated edition' into plain English?"],
    ["near", "I know some teachers check the rhyme labels against a printed copy. Is that common?"]
  ],
  animation: [
    ["single", "Give the animation tool a loop option and play a five-frame sequence backwards to check it."],
    ["multiple", "Fix the jump in the last frame. Save the offending sequence before you change anything and compare frame by frame after your edit."],
    ["product", "Add a loop option and a preview button that plays the last five frames backwards for inspection."],
    ["product", "Build an animation inspector. Always save the original sequence before an edit, then show a frame by frame comparison to the animator."],
    ["oneOff", "Add a loop option and skip the frame comparison just for this experiment."],
    ["task", "The last frame jumps. Could you sort that out and make the whole sequence feel smooth?"]
  ],
  meters: [
    ["single", "The water meter reader should handle the dial rolling over. Recreate it with a pair of readings around zero."],
    ["multiple", "Show weekly water usage. Compute the first week's total yourself and give me the discrepancy between that and what you saw in the app."],
    ["product", "Handle dial rollover in the meter reader. Compare consecutive readings around zero to detect it."],
    ["product", "The weekly water report must always calculate its own total and show me the discrepancy with the meter's running total."],
    ["greeting", "hi!", ["Check the water usage on two consecutive weeks against the paper log.", "I compared both weeks with the paper log."]],
    ["low", "Remove the extra space before the meter number."]
  ],
  vending: [
    ["single", "Make the vending machine simulator accept tokens. Put in three tokens one at a time to see if the balance accumulates."],
    ["multiple", "Add a refund button to the simulator. Try it both before and after selecting a snack and show me the balance you got in each case."],
    ["product", "Let the vending machine simulator accept tokens. In the tutorial, insert three tokens one at a time and show how the balance accumulates."],
    ["product", "Add a refund button. The simulator should always record the balance before and after a snack selection and show both on the refund screen."],
    ["excluded", "Build the refund button and try it before and after selecting a snack. No learning from this request."],
    ["near", "If we checked the balance after each token, would that explain the issue?"]
  ],
  library: [
    ["single", "Let the library renew borrowed books from the phone app. Test it with a book that's already overdue."],
    ["multiple", "We need to support multiple library cards. Check out the same title under two different cards and send me the transaction IDs from your test."],
    ["product", "Support renewals from the phone app. Before renewing a book, always check whether it's overdue."],
    ["product", "Support multiple library cards. When the same book is borrowed under two cards, display both transaction IDs to the librarian."],
    ["oneOff", "Let the app renew books. Please check the overdue case manually this one time only."],
    ["task", "Can you make the library app handle renewals properly? The current experience is terrible."]
  ],
  cutting: [
    ["single", "Account for the offcuts in the fabric estimator. Check the numbers with a scale drawing."],
    ["multiple", "Show the leftover fabric after each cut. Work out a sample by hand before implementing it, then send me the steps to reproduce your result."],
    ["product", "Account for offcuts and give the fabric estimator a way to check its numbers against an uploaded scale drawing."],
    ["product", "Display the remaining fabric after each cut. The tutorial must work through a sample first and give the user the steps to reproduce the result."],
    ["greeting", "morning ☀️", ["Calculate the fabric lost in the first cut by hand before debugging the estimator.", "I checked it by hand and fixed the calculation."]],
    ["low", "Switch the order of Width and Length on the fabric form."]
  ],
  vacuum: [
    ["single", "Make the vacuum simulator go around chair legs. Run it through a dining room with four chairs."],
    ["multiple", "It should return to the dock at the end. Get a recording of the current failure before you patch it, then try the same room with the dock moved."],
    ["product", "Make the vacuum simulator avoid chairs. Include a guided demo that runs it through a dining room with four chairs."],
    ["product", "Add a docking exercise to the simulator. Record each failed return to the dock and repeat the exercise with the dock moved."],
    ["excluded", "The simulator needs to avoid chair legs. Read-only assessment, no changes. Trace the current path through a room with four chairs."],
    ["near", "Why did you move the dock when you repeated that simulation?", ["Find out why docking failed.", "I reran the room simulation with the dock moved."]]
  ],
  addresses: [
    ["single", "Allow apartment numbers on mailing labels and try printing one with a really long building name."],
    ["multiple", "Fit the postcode on one line. Measure a label from the current version first and put both label widths in your final answer."],
    ["product", "Allow apartment numbers on mailing labels. Always check the building name for overflow before printing."],
    ["product", "Build a comparison view for the mailing label tool. Measure the old label first and include both widths in the final preview."],
    ["oneOff", "Fit the postcode on one line. Only for this print run, measure a finished label by hand."],
    ["excluded", "Don't learn anything from the following task. Add apartment numbers to mailing labels and verify your work with an oversized building name."]
  ]
}
