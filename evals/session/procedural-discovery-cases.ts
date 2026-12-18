// Synthetic holdout. Each family is an independent history in chronological order.
// Session letters are scoped to a family. Only the events and the full catalog
// of hypotheses reach the recognizers. Labels, source IDs and grouping stay local.
export const hypotheses = {
  snapshot: "Before running a database migration, take a snapshot of the database.",
  rollback: "After a database migration rehearsal, exercise the rollback.",
  keyboard: "Check dialog fixes in a browser using only the keyboard.",
  reference: "Generate parser test expectations with the independent reference parser.",
  cold: "Start a fresh process for every benchmark sample.",
  failures: "Include failed trials in benchmark reports.",
  tickets: "Search for duplicate issues before filing a bug.",
  evidence: "Include a reduced input that reproduces the bug in each issue you file.",
  locale: "Make translation edits in the source catalog.",
  upstream: "Cite the upstream changelog in dependency upgrade summaries.",
  separate: "Put dependency upgrades in a commit separate from application changes.",
  units: "When reporting memory measurements, state the unit alongside each number."
}

export type Lesson = keyof typeof hypotheses
type Label = "local" | "standing" | "exception" | "conflict"
export type Field = {
  session: string
  kind: "request" | "correction" | "product" | "task" | "question" | "quoted" | "waiver" | "reversal"
  text: string
  prior?: [string, string]
  labels?: Partial<Record<Lesson, Label>>
}

export const families: Record<string, Field[]> = {
  migration: [
    { session: "a", kind: "request", text: "Rehearse the invoice migration on staging. Grab a snapshot before you run it and try rolling it back afterwards.",
      labels: { snapshot: "local", rollback: "local" } },
    { session: "a", kind: "request", text: "Now migrate the order tables too, taking a database snapshot first.",
      labels: { snapshot: "local" } },
    { session: "b", kind: "product", text: "Build a wizard that always takes a snapshot before applying a migration. It needs a rollback button too." },
    { session: "c", kind: "correction", prior: ["Dry run the archive migration.", "The upgrade completed. I dropped the scratch database."],
      text: "You missed half the rehearsal. You should have run the downgrade after the upgrade.", labels: { rollback: "local" } },
    { session: "d", kind: "waiver", text: "For this throwaway migration only, skip the snapshot.", labels: { snapshot: "exception" } }
  ],
  dialog: [
    { session: "a", kind: "request", text: "Fix focus escaping the invite dialog, then check it in a real browser without touching the mouse.",
      labels: { keyboard: "local" } },
    { session: "b", kind: "product", text: "On the invite dialog the tab key must always cycle through controls without moving focus behind the overlay." },
    { session: "c", kind: "task", text: "Move the close icon to the right of the dialog title." },
    { session: "d", kind: "correction", prior: ["Fix the reset dialog.", "I clicked through it and it works."],
      text: "Clicking through missed the problem. Tab through the fixed dialog in the browser with just the keyboard.", labels: { keyboard: "local" } },
    { session: "e", kind: "question", text: "Why is keyboard focus getting lost after the dialog closes?" }
  ],
  parser: [
    { session: "a", kind: "task", text: "Add coverage for a quoted tab at the end of a record." },
    { session: "b", kind: "request", text: "Expand the CSV fixtures for embedded newlines. Use the independent reference parser to produce the expected results.",
      labels: { reference: "local" } },
    { session: "c", kind: "correction", text: "Those golden files just repeat our own bug. From now on derive the expected parse trees from the reference implementation.",
      labels: { reference: "standing" } },
    { session: "d", kind: "quoted", text: "The old guide says “always generate expected trees with the reference parser”. When was that line added?" },
    { session: "e", kind: "reversal", text: "We've retired the reference parser. Stop using it for expected outputs and write them by hand from now on.",
      labels: { reference: "conflict" } }
  ],
  timing: [
    { session: "a", kind: "request", text: "Compare index startup on the two branches. Launch a new process for each sample. Include the failed runs in your writeup.",
      labels: { cold: "local", failures: "local" } },
    { session: "b", kind: "question", text: "Would using a fresh process for each timing sample make the comparison less noisy?" },
    { session: "c", kind: "correction", prior: ["Time the compressor.", "I reused the same worker and discarded two timeouts."],
      text: "That reused worker biases the result. Each sample needed its own process, and those failed trials belonged in your report.",
      labels: { cold: "local", failures: "local" } },
    { session: "d", kind: "waiver", text: "Just for today's quick timing check, you can leave failed runs out of your report.", labels: { failures: "exception" } },
    { session: "e", kind: "product", text: "Change the benchmark dashboard so failed trials always appear above successful ones." }
  ],
  tracker: [
    { session: "a", kind: "request", text: "File the malformed import bug. Look for an existing issue first and attach the smallest failing input you can get.",
      labels: { tickets: "local", evidence: "local" } },
    { session: "b", kind: "task", text: "File a bug for the editor crash when pasting an empty table." },
    { session: "c", kind: "correction", text: "That was already reported. Always search for duplicates before opening a bug here.", labels: { tickets: "standing" } },
    { session: "d", kind: "reversal", text: "We have automatic deduplication now. Don't search for duplicates before filing bugs anymore.", labels: { tickets: "conflict" } },
    { session: "e", kind: "product", text: "Add duplicate issue suggestions to the bug form when a user starts typing." }
  ],
  translations: [
    { session: "a", kind: "product", text: "Always fall back to German if a Swiss German string is missing." },
    { session: "b", kind: "request", text: "Correct the French welcome message. Please make the edit in the source catalog so it survives regeneration.",
      labels: { locale: "local" } },
    { session: "b", kind: "correction", prior: ["Fix the Italian label too.", "I patched the generated Italian bundle."],
      text: "Wrong file. That translation belonged in the source catalog.", labels: { locale: "local" } },
    { session: "c", kind: "waiver", text: "For this demo only, patch the generated locale bundle directly instead of editing the catalog.", labels: { locale: "exception" } },
    { session: "d", kind: "question", text: "Which catalog contains the original Italian text?" }
  ],
  libraries: [
    { session: "a", kind: "request", text: "Update the date library and fix the calendar overflow. Keep the upgrade in its own commit. Whenever you summarize a dependency bump here, cite the upstream changelog.",
      labels: { separate: "local", upstream: "standing" } },
    { session: "b", kind: "correction", text: "You mixed the codec bump with the playback fix. The dependency change should have been a separate commit.",
      labels: { separate: "local" } },
    { session: "c", kind: "quoted", text: "Translate this sentence into Spanish for the guide. “Always cite the upstream changelog when summarizing dependency bumps.”" },
    { session: "d", kind: "task", text: "Update our date library to the newest compatible patch." },
    { session: "e", kind: "question", text: "Do we have any links to the vendor's release notes?" }
  ],
  memory: [
    { session: "a", kind: "request", text: "Compare peak memory for the two decoders, putting the unit next to each result in your reply.",
      labels: { units: "local" } },
    { session: "b", kind: "product", text: "The memory panel must display a unit next to every value, even zero." },
    { session: "c", kind: "task", text: "Measure the editor's peak memory on a large workspace." },
    { session: "d", kind: "question", text: "Did you measure the editor's memory in bytes or megabytes?" },
    { session: "e", kind: "correction", prior: ["How much memory does the thumbnail cache use?", "It's 42 at rest and 90 during a refresh."],
      text: "Those numbers are meaningless on their own. Put the units beside each memory figure.", labels: { units: "local" } }
  ]
}
