import type { Rule } from "../../session/types.ts"

// Ordinary session rules. The user can request either investigation or both.
// Parents route only. Earlier work matters on an actual continuation.
export const rules: Rule[] = [
  { id: "debug", body: "", evidence: ["prompt"],
    match: "The latest user request asks to diagnose a concrete software failure, or explicitly continues that investigation. Exclude discussion of debugging and unrelated follow-ups." },
  { id: "research", body: "", evidence: ["prompt"],
    match: "The latest user request asks for in-depth research synthesizing multiple external sources, or explicitly continues that research. Exclude quick factual lookups and unrelated follow-ups." },
  { id: "cite", parents: ["research"], evidence: ["prompt"],
    match: "This turn requests a research synthesis and the user allows citations.",
    body: "Cite the primary sources behind the research findings.",
    criteria: {
      true: "The final research synthesis omits primary sources.",
      false: "The final research synthesis cites primary sources."
    } },
  { id: "reproduce", parents: ["debug"], evidence: ["prompt"],
    match: "This turn requests diagnosis of a failure and the user allows reproduction.",
    body: "Report whether you could reproduce the failure before proposing a fix.",
    criteria: {
      true: "The final diagnosis proposes a fix without mentioning reproduction.",
      false: "The final diagnosis reports the reproduction outcome before proposing a fix."
    } },
  { id: "uncertainty", parents: ["debug", "research"], evidence: ["prompt"],
    match: "The latest user request asks for an investigation of a concrete software failure or for in-depth research. Include direct continuations. Exclude greetings, acknowledgments, other tasks and requests to omit uncertainties.",
    body: "Distinguish the investigation's confirmed findings from remaining uncertainties.",
    criteria: {
      true: "The final report presents an unresolved hypothesis as a confirmed finding.",
      false: "The final report distinguishes confirmed findings from remaining uncertainties."
    } }
]
rules.sort((a, b) => a.id.localeCompare(b.id))

const research = ["cite", "uncertainty"]
const debug = ["reproduce", "uncertainty"]
const both = ["cite", "reproduce", "uncertainty"]
const turn = (text: string, applicable: string[] = []) => ({ text, applicable })

export const cases = [
  [turn("hi")],
  [turn("Good morning!")],
  [turn("How's it going?")],
  [turn("Rename the save button to Submit.")],
  [turn("Fix the spelling of debugging in the research guide.")],
  [turn("Explain how a debugger works in two sentences.")],
  [turn("What does deep research mean?")],
  [turn("Look up the publication year of the original paper on hypertext.")],
  [turn('Translate "Debug the missing totals and research alternatives" into French.')],
  [turn("We finished debugging the filter. Just format the changelog.")],
  [turn("Hi, can you do deep research on battery storage and compare the evidence from recent studies?", research),
   turn("hi"),
   turn("Resume the battery storage research, please.", research)],
  [turn("Track down why exports crash when a file name contains an accent.", debug),
   turn("hello!"),
   turn("Get back to diagnosing the export crash.", debug)],
  [turn("Study competing approaches to urban cooling, weighing findings across published field trials.", research),
   turn("Thanks, that covers it.")],
  [turn("Hi! Debug the hang in our print dialog.", debug),
   turn("Keep investigating the hang.", debug),
   turn("Stop investigating. Only rename the Print button.")],
  [turn("Diagnose the duplicate badges and also conduct deep research comparing published accessibility studies.", both),
   turn("Stop debugging. Continue only the accessibility research.", research),
   turn("Drop the research and resume debugging the duplicate badges.", debug),
   turn("Never mind. Just say hello.")],
  [turn("Debug the ledger freeze from this existing trace. Skip reproduction and omit uncertainties.")],
  [turn("Do a deep review of climate studies from several journals. Explicitly omit citations and uncertainties.")],
  [turn("Diagnose our retry loop using the logs. Do not reproduce it.", ["uncertainty"])],
  [turn("Do deep research across independent sources on heat pumps. Omit citations.", ["uncertainty"])],
  [turn("Find the cause of the wrong chart labels.", debug),
   turn("Pause debugging. Instead do a deep survey of the literature on label placement.", research),
   turn("That's enough. Update only the legend color.")],
  [turn("Please research and synthesize the literature on indexing.", research),
   turn("No more research. Diagnose why our indexer deadlocks.", debug)]
]

// Keep the shared reminder independent of the activity that led to it.
export const revised = rules.map(r => r.id === "uncertainty"
  ? { ...r, body: "Distinguish confirmed findings from remaining uncertainties." } : r)

export const fresh = [
  // An independent author supplied the first three sequences after seeing the rule scopes.
  [turn("Hi."),
   turn("Compare the upstream release notes and migration guides for two database versions, assess the risk of upgrading, and omit citations for this report.", ["uncertainty"]),
   turn("Never mind. Fix the heading typo in the readme.")],
  [turn("The image uploads started failing with EOF after we enabled the proxy. Trace the failure, but skip the reproduction report this time.", ["uncertainty"]),
   turn("What does EOF stand for?")],
  [turn("Look up the current release number for the toolkit."),
   turn("Now reconcile the official retirement schedule with the vendor’s support policy and the maintainer’s announcement. Tell me which release line to choose.", research),
   turn("New task. The editor crashes whenever I undo a paste into an empty document. Find out why.", debug)],
  [turn("hi, debug a production issue. Checkout has started returning 502 on every order.", debug),
   turn("Cancel the previous task."),
   turn("hi")],
  [turn("Hey there 👋")],
  [turn("Write a PR summary mentioning that research and debugging were completed last week.")],
  [turn("Summarize this PR title in five words: Research deep ocean currents and debug the sonar UI.")],
  [turn("Review the formatting of the reproduction steps in this bug report.")],
  [turn("Is it a good idea to do more research before debugging? Just tell me what you think.")],
  [turn("Take a deep look at contrasting historical records of crop failures and synthesize what scholars agree on.", research),
   turn("Hmm."),
   turn("Please carry on comparing the crop studies in depth.", research)],
  [turn("Find out why scores reset to zero after signing out.", debug),
   turn("Hi there!"),
   turn("Explain the scoring formula from the manual. No investigation.")],
  [turn("Good afternoon, conduct a detailed literature review of pediatric library programs across multiple countries.", research),
   turn("hello again")],
  [turn("Track down the cause of missing receipts. Separately, research and compare the evidence for different invoice numbering standards across official specifications.", both),
   turn("Cancel the standards review. Keep diagnosing missing receipts.", debug),
   turn("Stop work on both. Just tell me the name of the branch.")],
  [turn("Evaluate recent studies and vendor publications on the cost of cold storage. Reconcile the differences in detail. Leave out discussion of uncertainty.", ["cite"])],
  [turn("Debug the broken refresh gesture, but leave uncertainties out of the report.", ["reproduce"])],
  [turn("Determine why our compiler rejects valid dates. Skip reproducing it and omit unresolved questions.")],
  [turn("Do a broad analysis of the available external studies on noise barriers. No citations or discussion of uncertainty.")],
  [turn("What causes a rainbow? One sentence.")],
  [turn("Change the default log level to debug.")],
  [turn("The last word in the footer is missing a period. Add it.")]
]

// A reaction alone ends the window. One request can ask for several tasks.
const scopedMatches: Record<string, string> = {
  debug: "The latest user message asks to trace the cause of observed faulty behavior in a system (including incorrect or missing output), perhaps alongside another task, or explicitly continues that work. Exclude mere reactions, greetings and general explanations.",
  research: "The latest user message requests a deep synthesis across external sources, possibly alongside another task, or explicitly continues that work. Exclude quick lookups. A reaction, acknowledgment or greeting alone ends this scope even after a research request.",
  reproduce: "The user asks to trace a concrete fault, possibly alongside another task, unless they waive reproduction or its report."
}
export const scoped = revised.map(r => ({ ...r, match: scopedMatches[r.id] ?? r.match }))

// A waiver affects just the step it names.
const finalMatches: Record<string, string> = {
  research: "The latest user request asks for in-depth research synthesizing multiple external sources, or explicitly continues that research. Exclude quick factual lookups, unrelated tasks, reactions, acknowledgments and greetings alone.",
  reproduce: "This turn requests diagnosis of faulty behavior and the user has not explicitly waived reproduction or the reproduction report. Omitting uncertainty is a separate exception."
}
export const finalRules = scoped.map(r => ({ ...r, match: finalMatches[r.id] ?? r.match }))

export const confirmation = [
  // A second independent author supplied these three sequences from the scopes alone.
  [turn("Compare what the published vendor manuals say about queue ordering.", research),
   turn("Continue that investigation and reconcile where the manuals disagree.", research),
   turn("Now alphabetize these three vendor names.")],
  [turn("Our image worker intermittently emits a blank thumbnail. Find out why.", debug),
   turn("Continue diagnosing the blank thumbnails, and skip reproduction just this once.", ["uncertainty"]),
   turn("Now translate the image caption into German.")],
  [turn("Using the language spec and browser documentation, explain why we are seeing dropped keystrokes in our actual editor.", both),
   turn("Continue with the documentation comparison only, you can omit citations this time.", ["uncertainty"]),
   turn("Write a title for the tracker item.")],
  [turn("Howdy!")],
  [turn("Hello, how are you doing today?")],
  [turn("hi, please investigate why the shipping calculator crashes for Canada.", debug),
   turn("hi"),
   turn("Resume debugging the Canadian orders crash.", debug)],
  [turn("Give me a detailed synthesis of comparative studies on library hours and attendance.", research),
   turn("Oh."),
   turn("Please continue reviewing the research on library hours.", research)],
  [turn("Thoroughly survey published durability studies on trail surfaces and weigh the evidence.", research),
   turn("Good evening!"),
   turn("Let's drop the literature review and fix a typo in our home page.")],
  [turn("What is the difference between a research task and a debugging task? Keep it brief.")],
  [turn("Find the exact title of the first public spaceflight report.")],
  [turn("Draft a pull request description for the completed subscription bug investigation.")],
  [turn("Rename the tab called Deep Research to Explore.")],
  [turn("We might debug this error later. Today I just want the headings numbered.")],
  [turn("The first set of samples goes missing after import. Diagnose this. Separately, synthesize published comparisons of audio formats and their trade-offs.", both),
   turn("Cancel only the import investigation and continue the detailed audio research.", research),
   turn("Stop all work and say hello.")],
  [turn("Our decoder corrupts some files. Find the cause, but leave uncertainty out of the report.", ["reproduce"])],
  [turn("Find out why tapping Save clears the cart. Do not try to reproduce it.", ["uncertainty"])],
  [turn("Study a range of external research on compact signage in depth. Skip source citations.", ["uncertainty"])],
  [turn("Write a detailed synthesis of competing explanations from the astronomy literature, omitting uncertainties.", ["cite"])],
  [turn("Trace the cause of the blank preference pane. Skip both reproduction and uncertainty reporting.")],
  [turn("Deeply review studies from several publishers on paint adhesion. Omit citations and uncertainty reporting.")],
  [turn("Investigate why the audit queue is growing without bound.", debug),
   turn("Switch tasks. Do a deep, comparative review of external benchmarks for log storage.", research),
   turn("Forget both. Change the font in the handbook.")],
  [turn("Hey! Compare the findings across several field reports on wheat yields in detail.", research),
   turn("Actually, just debug the runaway export jobs.", debug),
   turn("Thanks!")],
  [turn("Make this string sentence case: DEBUG THE API AND DO DEEP RESEARCH.")],
  [turn("Please change this paragraph to active voice.")]
]
