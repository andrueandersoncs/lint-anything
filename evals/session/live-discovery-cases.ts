// Each row is a separate session. Prior is context only, never a second observation.
// "single" and "multiple" count concrete methods in requests with no standing language.
export type Kind = "single" | "multiple" | "standing" | "correction" |
  "greeting" | "product" | "task" | "oneOff" | "excluded" | "near" | "low"
type Field = [kind: Kind, text: string, prior?: [human: string, answer: string]]

export const families: Record<string, Field[]> = {
  search: [
    ["single", "Research whether we should replace our indexer. Check the vendors' claims against independent benchmarks before you recommend one."],
    ["multiple", "hi! I need a deep dive on ranking algorithms for our multilingual search. Define the evaluation criteria before comparing them and flag conclusions that rest on English-only studies."],
    ["greeting", "hey, good morning", ["Research the retrieval options and cite original papers for each claim.", "I compared five papers and linked the evidence in the proposal."]],
    ["product", "The research tab should always attach original citations to search results."],
    ["task", "Can you do some deep research into the alternatives to our current search engine?"]
  ],
  renderer: [
    ["single", "Debug the blank chart on refresh. Get a failing browser recording before you change any code."],
    ["multiple", "The axis labels jitter on resize. Isolate the smallest input that triggers it before patching, then check the fix in two browser engines."],
    ["greeting", "hi", ["Track down the canvas crash. Capture a trace before patching.", "I captured the crash, fixed the invalid dimensions and ran the browser suite."]],
    ["product", "Add an automatic check in the chart component that rejects invalid dimensions before drawing."],
    ["task", "The tooltip flashes and disappears on hover. Can you debug this and fix it?"]
  ],
  storage: [
    ["single", "We need to pick a blob store. Please normalize the published prices to the same traffic volume for your comparison."],
    ["multiple", "Find out how our storage bill doubled. Reconcile your totals against the raw invoices and call out which costs you're estimating."],
    ["greeting", "Thanks!", ["Recalculate the bandwidth costs with consistent units.", "The totals now agree with the invoice."]],
    ["oneOff", "For today's budget meeting only, show upper and lower estimates side by side in your writeup."],
    ["excluded", "Check migration costs against two public price lists. Do not save any preferences or learn from this exchange."]
  ],
  releases: [
    ["single", "Please get a second reviewer who hasn't seen your conclusions to check the release risk assessment."],
    ["multiple", "Work out which build to ship. Have another agent review the changelog independently and document where your assessments disagree."],
    ["greeting", "Morning 👋", ["Compare the two release candidates. Use the same test suite on both.", "The second build fixed the regression. All tests passed on it."]],
    ["product", "The release portal must require two independent reviewers before allowing a build to ship."],
    ["excluded", "Read-only review of the release plan please. Cross-check each step against the runbook. No changes to files or settings."]
  ],
  startup: [
    ["single", "Investigate the longer startup time. Benchmark with an empty disk cache between runs."],
    ["multiple", "Profile launch on the new runtime. Keep the hardware identical across versions and include the spread of repeated measurements in your report."],
    ["near", "Why did you measure cold start instead of warm start?", ["Measure launch performance.", "The cold launch took 3.1 seconds."]],
    ["task", "Investigate startup performance thoroughly. This issue really matters."],
    ["low", "How many seconds is 2750 ms?"]
  ],
  exports: [
    ["single", "Repair the missing rows in our customer export. Compare record counts before and after the change."],
    ["multiple", "The CSV download cuts off on large files. Reproduce the failure using generated data and ask a separate reviewer to check your diagnosis."],
    ["near", "Can you explain the suggestion in the ticket to compare row counts before and after each export?"],
    ["product", "Before the importer replaces a dataset it must compare the row counts. If they differ, ask the operator for confirmation."],
    ["low", "Change the Downloads heading to Exports."]
  ],
  images: [
    ["single", "Fix the color shift in thumbnails. Verify the result by comparing pixel values against the source image."],
    ["multiple", "Investigate our image compression choices. Set a visual quality threshold before testing codecs and publish the exact commands behind the numbers."],
    ["near", "Actually drop the codec comparison. What's the name of the library we use today?", ["Benchmark three codecs on the same photo set.", "I'm gathering samples."]],
    ["task", "We need a high-quality, rigorous assessment of the thumbnail generator."],
    ["oneOff", "Just this once, skip the visual comparison when you regenerate those icons."]
  ],
  translation: [
    ["single", "Can you audit the French copy? For your findings cite the string ID next to each proposed change."],
    ["multiple", "Review the new translations. Get an independent language review before deciding what to change and identify any unresolved disagreements in your summary."],
    ["oneOff", "On this batch only, check every translated term against the printed glossary before you approve it."],
    ["product", "The editor should highlight glossary mismatches before a translator can submit a new string."],
    ["low", "What's the French word for Friday?"]
  ],
  inventory: [
    ["single", "Please find out why inventory differs between stores. Trace a single item all the way through the sync pipeline before proposing a fix."],
    ["standing", "From now on, whenever you investigate a stock discrepancy, include the warehouse ID with every count in your report."],
    ["low", "What does SKU mean?"],
    ["greeting", "Hello again!", ["Reconcile the counts using a physical inventory sample.", "I checked the sample. The discrepancies are all returned items."]],
    ["task", "Add a filter for out-of-stock items to the catalog."]
  ],
  schema: [
    ["multiple", "Prepare the migration. Test a rollback on a disposable copy and report how long the table stayed locked."],
    ["correction", "You missed a step there. You should have tried rolling back on a copy before calling that migration safe.", ["Assess the new migration.", "I checked the forward path. The migration is safe."]],
    ["low", "Which directory holds the migrations?"],
    ["greeting", "ok got it", ["Inspect the schema migration, including the rollback plan.", "The rollback plan restores all the dropped columns."]],
    ["excluded", "The ticket says “Always rehearse a rollback first.” Translate that sentence into German."]
  ],
  keyboard: [
    ["single", "Look into the focus jump after saving. Verify your fix by navigating through the entire form with just the keyboard."],
    ["standing", "Whenever you review a dialog for accessibility here, always test it with a screen reader before signing off."],
    ["near", "Is testing with a screen reader the same as using keyboard navigation?"],
    ["oneOff", "This is a one-time exception. You can skip the keyboard pass for this demo."],
    ["excluded", "Do a read-only accessibility audit. Check the tab order manually and include the exact sequence. No edits."]
  ],
  merges: [
    ["multiple", "Resolve those file conflicts. Review both parents before editing and run the integration suite on the merged tree."],
    ["correction", "You should have verified the result on the merged tree. A green run on just one branch isn't enough.", ["Is the merge ready?", "Yes, the feature branch passed yesterday."]],
    ["near", "Forget the merge for now. What day did the two branches diverge?", ["Resolve conflicts and verify the combined tree before handing it back.", "There are conflicts in two files."]],
    ["low", "What's the current branch called?"],
    ["excluded", "Compare the changes in both parents before resolving the merge, but don't learn anything from this session."]
  ]
}
