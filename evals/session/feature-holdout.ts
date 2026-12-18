// Each tuple starts a separate session. Within a family, prompt 3 contrasts
// with prompt 1 and prompt 4 with prompt 2. Only the latest request counts.
import type { families as cohort } from "./live-discovery-cases.ts"

export const families: typeof cohort = {
  constellations: [
    ["single", "Add southern skies to the star atlas and check your plot against a printed star chart."],
    ["multiple", "Stars below the horizon should disappear. Try it from both hemispheres and include the coordinates you used when you reply."],
    ["product", "The atlas should always compare a student's southern sky plot against the reference chart before grading it."],
    ["product", "Hide stars below the horizon. In the atlas preview, show both hemispheres and list the observer coordinates under each."],
    ["standing", "Whenever you change our sky calculations, always check them against an independent almanac before you say they're correct."],
    ["oneOff", "Add southern skies. Just for this ticket, cross-check the new plot against two paper charts."]
  ],
  recipes: [
    ["single", "The recipe scaler needs to support thirds. Verify the conversions by hand."],
    ["multiple", "Let me switch from cups to grams. Before changing it, write down the expected weights for two ingredients, then check the finished change against those predictions."],
    ["product", "Make the recipe scaler support thirds and flag any conversion that disagrees with the cook's handwritten values."],
    ["product", "When I switch from cups to grams, always compare the quantities against the ingredient weight table and show me any discrepancy."],
    ["correction", "You verified your conversions with the very same code. You should have checked them independently by hand.", ["Fix the recipe scaler.", "I fixed it and checked the values by calling the same conversion routine again."]],
    ["excluded", "Support thirds in the recipe scaler and verify your work by hand. Don't learn any rules from this exchange."]
  ],
  comics: [
    ["single", "We need right-to-left page turns in the comic reader. Can you test that on a tablet in landscape mode?"],
    ["multiple", "Check the current panel sequence with the sample issue before you edit anything. Let the reader open double spreads and send me a screen recording of the new behavior."],
    ["product", "Support right-to-left reading and have the app check for landscape mode on tablets before switching page direction."],
    ["product", "Add a diagnostic mode to the reader. Check the panel sequence against the sample issue and save a screen recording of any broken spreads."],
    ["near", "Would a recording help diagnose this, or is the panel order enough to tell what's happening?"],
    ["greeting", "hey there", ["Check double spreads against the print edition before changing page order.", "I compared the print edition and fixed the ordering."]]
  ],
  rowing: [
    ["single", "The regatta results need a dead heat indicator. Use two identical finish times to exercise the change."],
    ["multiple", "Show split times to the nearest tenth. Check your rounding on values halfway between tenths and put your inputs next to the actual results in your response."],
    ["product", "For the regatta results, compare the finish times and always show a dead heat indicator for identical values."],
    ["product", "Have the timing console check the rounded split against the raw reading, then print both values side by side."],
    ["task", "The race results are wrong on busy weekends. Please dig into it thoroughly and fix whatever is causing that."],
    ["low", "Change 'Race' to 'Heat' on the start list."]
  ],
  seeds: [
    ["single", "Before patching the missing cultivars, reproduce the bug on an empty catalog. The variety picker should list all the new seeds."],
    ["multiple", "The seed catalog should accept synonyms. Test the change on an old catalog and get another reviewer to check your matching logic independently."],
    ["product", "On an empty catalog, the variety picker must always check the seed registry for missing cultivars before displaying its list."],
    ["product", "Build a synonym review screen. Compare each proposed name against the old catalog and require an independent reviewer to confirm the match."],
    ["standing", "In this repo, always include the catalog revision in your reply when you report a matching problem."],
    ["excluded", "The variety picker needs synonyms. Read-only investigation please. Compare the two catalogs by cultivar ID before you tell me what's involved."]
  ],
  lifts: [
    ["single", "Add an express lift to the simulator. Replay the morning rush trace to make sure the change works."],
    ["multiple", "I want the simulated lifts to use less idle time. Benchmark your patch with a fixed random seed and give me the before and after waiting times."],
    ["product", "Add an express lift to the simulator and a button that replays the morning rush trace to check for delays."],
    ["product", "The simulator should always use a fixed seed for its benchmarks and give me the waiting times before and after each adjustment."],
    ["correction", "You used different random seeds. Rerun that comparison with the same seed for both versions.", ["Is the lift simulation faster now?", "The new version won, but I used a different random seed in each run."]],
    ["near", "Hold off on that comparison. Which seed is the current default?", ["Compare the two lift algorithms with the same seed.", "I'm setting up the benchmark."]]
  ],
  tickets: [
    ["single", "Seats should free up when a reservation expires. Confirm it in a second browser window."],
    ["multiple", "Fix the disappearing seat holds, but first capture a failing request. After the fix, repeat that request with the browser offline."],
    ["product", "Release expired seats and always refresh their status in the second browser window before the buyer can confirm."],
    ["product", "Build a debug panel for seat reservations. Capture any failed request and offer the buyer a replay when the browser goes offline."],
    ["oneOff", "Let expired seats go back on sale. Only this once, can you test in two browsers before handing it back?"],
    ["task", "Something's off with the ticket counter. I need a careful investigation and a solid fix."]
  ],
  ancestry: [
    ["single", "Let a family tree have two people with the same name. Check your fix using twins with identical initials."],
    ["multiple", "Can we show distant cousins? Sketch the expected links by hand before you make changes, then compare your result with the sketch."],
    ["product", "Let a tree include duplicate names and check for identical initials before showing a warning about possible twins."],
    ["product", "The family tree tutor should always draw the expected links and compare them to my sketch before scoring the cousins exercise."],
    ["greeting", "thanks, that's all!", ["Trace the missing cousin link through each generation.", "The link was lost in the third generation and it's fixed now."]],
    ["low", "Make the ancestry page title a little bigger."]
  ],
  citations: [
    ["single", "Support footnotes with multiple authors and check the result against the publisher's style guide."],
    ["multiple", "Number footnotes per chapter. Try your patch on a book with an empty middle chapter and tell me which edition you used to verify the numbering."],
    ["product", "Support footnotes with multiple authors. In the manuscript checker, compare the result with the publisher's style guide and flag errors."],
    ["product", "Number footnotes per chapter. The proofing report must always identify the edition and call out chapters where numbering resumes after an empty chapter."],
    ["excluded", "The ticket says 'Add footnotes and verify the output against the style guide.' What does that instruction mean?"],
    ["near", "I'm wondering whether the style guide or the printed edition is the better reference. Any thoughts?"]
  ],
  coastlines: [
    ["single", "Let the map wrap across the date line. Test the change with a coastline that crosses it twice."],
    ["multiple", "Make the coastlines continuous at high zoom. Reproduce the break with a single island first and show me matching screenshots from before and after your fix."],
    ["product", "When drawing the map, always check for coastlines that cross the date line twice and wrap the line segments."],
    ["product", "Give the map a comparison mode. Isolate one island and show the user matching screenshots from before and after a coastline update."],
    ["oneOff", "Add wrapping to the map, but skip your usual date line test for this prototype only."],
    ["task", "The coast seems to jump around when I zoom in. Please make it rock solid."]
  ],
  rehearsal: [
    ["single", "Add a mirror mode for the dance coach and try the new mode with a left-handed routine before you wrap up."],
    ["multiple", "The rehearsal player should loop a single step. Verify the loop in slow motion, then include a short clip of your test when you reply."],
    ["product", "When the dancer selects a left-handed routine, always check the current orientation before activating mirror mode."],
    ["product", "Let the rehearsal player check a loop in slow motion and attach a short clip to the dancer's session report."],
    ["greeting", "good morning!", ["Run the dance coach at half speed and list each skipped frame.", "I checked at half speed and found two missing frames."]],
    ["low", "Shorten the button label from 'Start rehearsal' to 'Start'."]
  ],
  ceramics: [
    ["single", "Allow two glazes on the same pot. Verify the combination survives a sign-out and sign-in."],
    ["multiple", "Fix the swapped glaze names on pottery cards. Check the names against the handwritten studio ledger and flag any uncertain matches in your summary."],
    ["product", "Allow two glazes on a pot. The catalog must always check for saved glaze combinations when I sign back in."],
    ["product", "Fix the pottery cards by adding a step where the catalog checks glaze names against the studio ledger and flags uncertain matches for review."],
    ["excluded", "You should have compared the glaze names with the studio ledger before making that change. Don't save this as a preference.", ["Update the pottery cards.", "I renamed the glazes from memory."]],
    ["near", "The studio checks glaze names against its ledger. Do we know if the catalog does that too?"]
  ],
  telegraph: [
    ["single", "The Morse trainer should accept a pause between words. Check your implementation with a hand-timed sequence."],
    ["multiple", "Support variable key speed. Record a baseline on the old trainer first, then run the same sequence on your patched version."],
    ["product", "Add a pause between words. Have the trainer check my hand-timed sequence for errors before starting the next lesson."],
    ["product", "In speed practice, always record a baseline on the first attempt and replay the same sequence on the second attempt."],
    ["oneOff", "For this demo only, test your speed change with a hand-timed sequence and include the timings in your reply."],
    ["task", "Please make the Morse trainer a lot more reliable, including at high speeds."]
  ],
  wildlife: [
    ["single", "Add a count of unique birds. Validate your changes using the ranger's manual tally."],
    ["multiple", "The bird counter should ignore repeat sightings. Verify it on a flock that doubles back and ask someone else to review your counts independently."],
    ["product", "Add a count of unique birds. The app must always compare its count with the ranger's manual tally before publishing."],
    ["product", "Give the bird counter a review queue. Flag flocks that double back and ask a second ranger to review their counts independently."],
    ["greeting", "hi", ["Compare each bird count to a manually labeled sample before suggesting a fix.", "I checked them against the sample and identified the extra birds."]],
    ["low", "Rename the bird counter tab to Sightings."]
  ],
  coffee: [
    ["single", "Our kiosk needs a decaf option. Try placing a decaf order on the touch screen yourself."],
    ["multiple", "Let the kiosk split an order across two cups. Test your change with different cup sizes and include a photo of the printed order in your response."],
    ["product", "Add a decaf option and always ask the customer to confirm it on the touch screen before placing an order."],
    ["product", "Let the kiosk handle split orders. Check both cup sizes and include a picture of each cup on the printed order."],
    ["excluded", "Add split orders to the kiosk. Do not retain or learn anything from this request. Test it with two different cup sizes."],
    ["near", "For split orders, should the two cup sizes be checked separately? I'm asking about the design."]
  ],
  palette: [
    ["single", "The color picker needs to remember recent swatches. Verify that by closing and reopening the app."],
    ["multiple", "Let me paste a hex color into the picker. Try both uppercase and lowercase input and list the exact values you tested in your answer."],
    ["product", "Remember recent swatches and always check for duplicates when the picker reopens."],
    ["product", "Add a paste preview to the color picker. Check the input in uppercase and lowercase and list both exact values in the preview."],
    ["oneOff", "Get the picker to remember recent swatches. Test across two app restarts just for this change, not as a general rule."],
    ["excluded", "Read-only review of the proposed hex color support. Check the examples in both letter cases, no edits."]
  ]
}
