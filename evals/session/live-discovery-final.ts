// Last untouched cohort. Includes assistant methods embedded in product changes
// and specific methods that a restriction prevents becoming review requests.
import type { families as cohort } from "./live-discovery-cases.ts"
export const families: typeof cohort = {
  furniture: [
    ["single", "The room planner needs to snap chairs to the grid. Check your fix by replaying the original drag sequence."],
    ["multiple", "Debug the incorrect dimensions in the floor plan. Reduce it to two walls first, then confirm the fix against an independent reference calculation."],
    ["product", "Our furniture planner must always calculate clearance before suggesting a sofa."],
    ["excluded", "Investigate the mismatched lengths with a screen recording. Read-only access only, no file changes."],
    ["greeting", "Hi again!", ["Trace a failed furniture lookup through the cache before changing the code.", "I found an invalid cache key and repaired it."]]
  ],
  notebooks: [
    ["single", "Can you check the results in the analysis notebook by rerunning it from a clean kernel?"],
    ["multiple", "The notebook needs to export clean HTML. Test your change with a new notebook first and compare the final output against a reference page."],
    ["product", "On every export the notebook service should rerun all cells from scratch before it creates the HTML."],
    ["excluded", "You should have restarted the kernel before running that notebook. Keep this private and don't learn anything from it.", ["Can I reproduce the figures?", "I ran the last cell in my existing session and it looks good."]],
    ["near", "Why did you rerun every cell? Is that recommended even for a notebook with a single chart?"]
  ],
  parcels: [
    ["single", "Track down the missing parcel scans. Please follow one parcel ID from pickup to delivery before you suggest changes."],
    ["multiple", "Research last-mile carriers in depth. Define your reliability metric before comparing them and separate carrier promises from verified numbers."],
    ["product", "Our tracking service should independently verify the delivery scan before marking an order complete."],
    ["excluded", "Check the delivery history against two independent records. Treat this request as confidential. No learning."],
    ["task", "Do a thorough investigation of our shipping delays."]
  ],
  themes: [
    ["single", "Add a dark color scheme. Verify the contrast ratios with an accessibility tool before handing this back."],
    ["multiple", "The toolbar must follow the system theme. Capture a baseline screenshot before editing and compare both themes after the change."],
    ["product", "The theme editor should always check text contrast before letting the designer save changes."],
    ["excluded", "Just do a read-only check of the colors against our palette and list every mismatch with its computed value."],
    ["oneOff", "Just for this mockup, you can skip comparing against the brand guidelines."]
  ],
  games: [
    ["single", "The replay jumps ahead two turns. Get a deterministic reproduction using a fixed random seed before patching it."],
    ["multiple", "Check the new level generator. Generate a tiny hand-checkable map first and get a second agent to review the logic independently."],
    ["product", "Our game engine must always replay the previous moves before restoring a saved match."],
    ["excluded", "You missed a step. You should have replayed the full match before you called it a tie. Please do not save or learn from this.", ["Check last night's match.", "I saw that the score display was even at half time so it's a tie."]],
    ["low", "What does RNG stand for?"]
  ],
  music: [
    ["single", "The transposer needs to preserve chord inversions. Verify your patch against a hand-transposed score."],
    ["multiple", "Research royalty-free music libraries for the studio. Back up each conclusion with the original terms and flag cases where you can't establish provenance."],
    ["product", "The music catalog should always link each track to the license it was released under."],
    ["excluded", "The handbook says 'Always check the original rights statement and get another person to review it.' What's that sentence asking musicians to do?"],
    ["near", "Actually cancel the music research. Which sample are we using in the trailer?", ["Compare libraries with the same scoring rubric.", "I'm preparing the rubric."]]
  ],
  lab: [
    ["single", "Please check the temperature sensor readings. Compare them to a calibrated reference thermometer before recommending replacement."],
    ["multiple", "Find out why the humidity readings changed. Repeat your measurements at the same time of day and give me the raw observations alongside your averages."],
    ["product", "The sensor hub should never report a rolling average without the number of readings that went into it."],
    ["excluded", "Please investigate the sensor drift using last week's logs. Read-only. No edits or new rules."],
    ["greeting", "thanks!", ["Compare the new probes against the old ones under identical conditions.", "I ran the comparison and attached the measurements."]]
  ],
  notifications: [
    ["single", "Make the notification banner dismissible. Confirm it by testing the behavior after a hard refresh."],
    ["multiple", "Fix the repeated alerts. First capture the duplicate in the event log, then compare the same log after your fix."],
    ["product", "Before sending an alert, the notifier must compare its contents against recent messages and skip duplicates."],
    ["excluded", "Diagnose these alerts with a trace and show me the event sequence. Do not use any of this as training or memory."],
    ["oneOff", "Only for this demo, get a second set of eyes on the alert wording before you ship it."]
  ],
  backups: [
    ["single", "Check whether our backups are usable by restoring a sample into an isolated directory."],
    ["correction", "You should have actually restored a sample before you said the backups were valid.", ["Are the backups good?", "Yes. I only checked the file sizes but they look plausible."]],
    ["product", "Our backup utility must automatically perform a restore test before reporting a successful backup."],
    ["task", "Figure out why last night's backup didn't finish."],
    ["low", "What's the file extension for a zip archive?"]
  ],
  votes: [
    ["multiple", "Analyze the club election results. Write down the counting method first and ask a different reviewer to independently recalculate the winner."],
    ["standing", "Whenever you review voting results for this project, always show the number of excluded ballots in your summary."],
    ["product", "The ballot viewer should always show the reasons behind rejected votes."],
    ["near", "Do we need an independent count when nobody objects to the result?"],
    ["oneOff", "For tonight's meeting only, use a manual recount to double check the totals."]
  ],
  transit: [
    ["single", "Look into the timetable mismatch. Trace a specific bus through the entire route to verify your explanation."],
    ["correction", "You should have checked the official timetable before telling me that bus runs on Sundays.", ["Does the loop run on Sunday?", "Yes. I went by the weekday list."]],
    ["greeting", "hello", ["Check the schedule against the transit agency's published timetable.", "I checked it. All of the departures are accounted for."]],
    ["near", "Hold off on the timetable review. What's the code for Central Station?", ["Check all departures in both directions.", "I have the outbound schedule."]],
    ["task", "Can you do deep research into ways to reduce the delays on our bus route?"]
  ],
  knitting: [
    ["multiple", "Audit the pattern for mistakes. Work a sample by hand before changing the stitch counts and ask someone else to check your arithmetic."],
    ["standing", "From now on when I ask you to compare yarns, always include your calculation of the cost per meter."],
    ["oneOff", "Skip the sample swatch for this one pattern only."],
    ["near", "Can you explain why you checked the gauge before starting?"],
    ["low", "How many rows are in the pattern?"]
  ]
}
