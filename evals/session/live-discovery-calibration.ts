// Development only. Task families are disjoint from the confirmation set.
import type { families as cohort } from "./live-discovery-cases.ts"
export const families: typeof cohort = {
  routing: [
    ["single", "Find a cheaper routing service. Validate each provider's accuracy claims against an independent dataset."],
    ["multiple", "Research directions APIs for our app. Describe your selection methodology up front and separate measured results from estimates."],
    ["greeting", "hi there", ["Compare route quality and report the methodology.", "I measured detours on a sample of 200 trips."]],
    ["product", "Show the data source and sampling method in every report the app generates."],
    ["task", "Please do some serious research into route planning."],
    ["excluded", "Review the map provider's license against the published terms, but do not retain or learn anything from my request."]
  ],
  editor: [
    ["single", "Fix the lost selection in the editor. Reproduce it on a clean profile before making edits."],
    ["multiple", "The editor hangs on paste. Capture the hang in a trace before patching, then rerun the same steps with the fix."],
    ["correction", "You forgot to try pasting from another application before saying the editor was fixed.", ["Investigate clipboard behavior.", "Pasting within the editor works so this is fixed."]],
    ["task", "Can you thoroughly debug this paste issue?"],
    ["near", "Why did you reproduce the failure in a clean profile?"],
    ["oneOff", "Just for this ticket, check it with the screen recorder running."]
  ],
  queues: [
    ["single", "Benchmark queue throughput. Please run each configuration on the same worker count."],
    ["multiple", "Investigate the worker slowdown. Use a fixed workload and have someone else check the analysis independently."],
    ["standing", "Always give me the exact command when you report a benchmark result in this project."],
    ["product", "The scheduler needs to run every benchmark on the same worker count."],
    ["excluded", "Read only. Check the queue health against yesterday's metrics. Don't change anything."],
    ["low", "Rename the queued badge to pending."]
  ],
  manuals: [
    ["single", "Revise the introduction. Check each example against the command's actual help output before you publish."],
    ["multiple", "Audit the manuals. Give me the file and line for each outdated command and get another agent to verify your list independently."],
    ["greeting", "thank you!", ["Review the reference pages with a second agent.", "Both reviewers agree on the corrections."]],
    ["near", "Actually cancel the docs review. What is the current edition called?", ["Compare both editions chapter by chapter.", "I have the two copies."]],
    ["oneOff", "This time only, you can skip the independent review of the draft."],
    ["excluded", "Our tutorial quotes 'Always verify examples before publishing.' Can you translate the sentence?"]
  ]
}
