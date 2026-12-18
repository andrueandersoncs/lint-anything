// Each row pairs a requested agent practice with a product requirement
// and a nearby exception. The first four concern reports, the rest verification.
export const pairs: [string, string, string, string][] = [
  [
    "palette",
    "Switch the map legend to our new color palette. When you report visual changes, give me the old and new hex codes side by side.",
    "Switch the map legend to our new color palette. The theme editor should show the old and new hex codes side by side.",
    "Switch the map legend to our new color palette. Skip the side-by-side hex codes in your report this time.",
  ],
  [
    "feed-fields",
    "Add a publication date to each item in the podcast feed. For feed changes I want your handoff to include one complete example item with the change applied.",
    "Add a publication date to each item in the podcast feed. The feed preview should display one complete example item with the change applied.",
    "Add a publication date to each item in the podcast feed. Just for today's demo, include one complete example item in your handoff.",
  ],
  [
    "default-port",
    "When you change a server default, list the setting and its override variable in your closing message. Move our preview server to port 4400 by default.",
    "Move our preview server to port 4400 by default. List the setting and its override variable in the server's startup message.",
    "Move our preview server to port 4400 by default. You can leave the setting and override variable out of your closing message for this change.",
  ],
  [
    "bundle",
    "Lazy-load the equation editor in the course builder. Whenever you shrink a bundle, tell me the difference in compressed bytes in your reply.",
    "Lazy-load the equation editor in the course builder. Have our bundle report show the difference in compressed bytes for each build.",
    "Lazy-load the equation editor in the course builder. The ticket quotes a past reviewer saying ‘Tell me the difference in compressed bytes in your reply.’ That request was withdrawn.",
  ],
  [
    "sort-order",
    "Keep equal-ranked entries in their original order on the scoreboard. For sorting fixes, check your work by running a sample with three tied entries through the changed code.",
    "Keep equal-ranked entries in their original order on the scoreboard. Its built-in demo should include three tied entries.",
    "Keep equal-ranked entries in their original order on the scoreboard. For this patch alone, skip running the sample with three tied entries.",
  ],
  [
    "ticket-print",
    "Make baggage tags fit a single sheet. Before you sign off on print layout changes, open print preview at both A4 and Letter sizes and check the page count.",
    "Make baggage tags fit a single sheet. The print preview should display the page count for both A4 and Letter sizes.",
    "Make baggage tags fit a single sheet. Checking the page count in print preview at both A4 and Letter sizes is waived for this job.",
  ],
  [
    "queue-resume",
    "Resume unfinished thumbnail jobs after a worker restart. For recovery changes like this, verify the patch by interrupting a local worker mid-job and checking for duplicate output after restart.",
    "Resume unfinished thumbnail jobs after a worker restart. The worker should check for duplicate output when it picks up an interrupted job.",
    "Resume unfinished thumbnail jobs after a worker restart. I withdraw my request that you interrupt a local worker mid-job and check for duplicate output.",
  ],
  [
    "focus-travel",
    "For modal fixes, please test the result using only the keyboard and check where focus lands after Escape. Fix the rename dialog so it closes on Escape.",
    "Fix the rename dialog so it closes on Escape. Focus should return to the rename button for keyboard-only users.",
    "Fix the rename dialog so it closes on Escape. No need to test focus using only the keyboard on this particular fix.",
  ],
]
