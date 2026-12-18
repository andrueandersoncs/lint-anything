// Independent confirmation cohort. No migration, keyboard, parser, benchmark,
// bug filing, translation, dependency upgrade or memory reporting examples.
import type { Field as Original } from "./procedural-discovery-cases.ts"

export const hypotheses = {
  phone: "Check layout changes at a phone-sized viewport.",
  captures: "Show before and after screenshots for layout fixes.",
  dryrun: "Preview the files that would be included before publishing a package.",
  install: "After publishing a package, install it in a clean project.",
  clock: "Use a fake clock for date-sensitive tests.",
  zone: "Run date-sensitive tests in more than one time zone.",
  trace: "In CPU investigations, collect a profiler trace.",
  hotspot: "In CPU investigation reports, name the function consuming the most CPU.",
  severity: "Present code review findings in descending order of severity.",
  snippets: "Execute the new commands in a tutorial to check that they work.",
  chronology: "Arrange incident summaries in chronological order.",
  first: "Start a CI failure investigation at the earliest failing job."
}
type Field = Omit<Original, "labels"> & {
  labels?: Partial<Record<keyof typeof hypotheses, "local" | "standing" | "exception" | "conflict">>
}

export const families: Record<string, Field[]> = {
  layout: [
    { session: "a", kind: "request", text: "Sort out the clipped section headings. Check on a phone width too, and show me screenshots from before and after the fix.",
      labels: { phone: "local", captures: "local" } },
    { session: "b", kind: "task", text: "Fix the alignment of the profile header." },
    { session: "c", kind: "product", text: "Add a slider that compares before and after images. On phones it should fill the screen." },
    { session: "d", kind: "correction", prior: ["Fix the gap above the menu.", "The wide desktop preview looks good now."],
      text: "That check missed the point. You needed to try the new layout at phone width as well.", labels: { phone: "local" } },
    { session: "e", kind: "waiver", text: "No before and after screenshots needed for this spacing tweak only.", labels: { captures: "exception" } }
  ],
  publishing: [
    { session: "a", kind: "question", text: "Does a package preview show ignored files?" },
    { session: "b", kind: "request", text: "Ship the logger patch. Preview the files that will go into the package before publishing it. Then install the published package in a clean project.",
      labels: { dryrun: "local", install: "local" } },
    { session: "b", kind: "request", text: "Publish the companion plugin too, checking the file list first.", labels: { dryrun: "local" } },
    { session: "c", kind: "correction", text: "You only tried the local build. The published library should have been installed in a fresh project.", labels: { install: "local" } },
    { session: "d", kind: "product", text: "The package manager should always preview which files it is about to publish." }
  ],
  calendar: [
    { session: "a", kind: "task", text: "Add tests for a leap year birthday." },
    { session: "b", kind: "request", text: "Cover the end of daylight saving in the calendar tests. Freeze the clock with a test double and run the suite in both Tokyo and London time.",
      labels: { clock: "local", zone: "local" } },
    { session: "c", kind: "correction", text: "That test still reads the wall clock. For time-dependent tests in this repo always use a fake clock.",
      labels: { clock: "standing" } },
    { session: "d", kind: "quoted", text: "Our contributor guide used to say “always run date tests in multiple time zones”. Which commit removed that?" },
    { session: "e", kind: "reversal", text: "We no longer allow fake clocks in date-sensitive tests. Use the actual system clock from now on.",
      labels: { clock: "conflict" } }
  ],
  profiling: [
    { session: "a", kind: "request", text: "Investigate high CPU during thumbnail generation. Grab a profiler trace. Whenever you report on a CPU problem here, name the hottest function.",
      labels: { trace: "local", hotspot: "standing" } },
    { session: "b", kind: "product", text: "Render the function with the highest CPU use at the top of the profiling window." },
    { session: "c", kind: "correction", prior: ["Why does search peg a core?", "Probably the tokenizer. I only read the code."],
      text: "You should have collected a CPU profile and identified the biggest CPU consumer by function name in your answer.",
      labels: { trace: "local", hotspot: "local" } },
    { session: "d", kind: "waiver", text: "For this one CPU investigation, it's fine to skip capturing a profiler trace.",
      labels: { trace: "exception" } },
    { session: "e", kind: "question", text: "What does the width of a bar in a CPU flame chart mean?" }
  ],
  reviewing: [
    { session: "a", kind: "request", text: "Review the offline sync patch, listing the most serious findings first.", labels: { severity: "local" } },
    { session: "b", kind: "product", text: "Change the findings panel so it sorts results by severity, highest first." },
    { session: "c", kind: "correction", text: "You buried the data loss risk under nits. Order your code review findings by severity from worst to least serious.",
      labels: { severity: "local" } },
    { session: "d", kind: "task", text: "Review the offline sync patch for race conditions." },
    { session: "e", kind: "reversal", text: "Change how you report code review findings going forward. Group by file path instead of ordering by severity.",
      labels: { severity: "conflict" } }
  ],
  tutorial: [
    { session: "a", kind: "request", text: "Write a quickstart for the image converter. Check the commands you put in it by actually running them.",
      labels: { snippets: "local" } },
    { session: "a", kind: "correction", text: "That last example fails. You should have tried the tutorial commands yourself.", labels: { snippets: "local" } },
    { session: "b", kind: "waiver", text: "For this tutorial only, don't execute the example commands.", labels: { snippets: "exception" } },
    { session: "c", kind: "quoted", text: "Add a note to the style guide saying “Always run your tutorial commands before submission”." },
    { session: "d", kind: "question", text: "Why would the second quickstart example fail in a new shell?" }
  ],
  incident: [
    { session: "a", kind: "product", text: "Display incident entries oldest first in the admin app." },
    { session: "b", kind: "request", text: "Summarize the checkout outage in the order things happened, from the first alert through recovery.", labels: { chronology: "local" } },
    { session: "c", kind: "task", text: "Summarize what happened during last night's backlog incident." },
    { session: "d", kind: "correction", prior: ["Write up the storage outage.", "Storage recovered at noon. The alarm fired at eleven."],
      text: "You jumped backwards in time again. Always put events in chronological order when you summarize an incident.", labels: { chronology: "standing" } },
    { session: "e", kind: "question", text: "Which alert arrived first during the storage outage?" }
  ],
  pipeline: [
    { session: "a", kind: "request", text: "Figure out why CI went red. Start with the first job that failed.", labels: { first: "local" } },
    { session: "b", kind: "task", text: "Find out why the latest build failed." },
    { session: "c", kind: "correction", prior: ["Diagnose the broken CI run.", "I started by checking the downstream packaging error."],
      text: "That was a cascade. The job that failed earliest is where you should have started your investigation.", labels: { first: "local" } },
    { session: "d", kind: "product", text: "The CI page should always open the log of the earliest failed job by default." },
    { session: "e", kind: "question", text: "Can I pin the first failing job in the CI sidebar?" }
  ]
}
