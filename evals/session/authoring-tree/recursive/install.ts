// Compose the same 32 instructions under reusable branches. The installation
// contains only ordinary Markdown. No task IDs or rubric labels enter it.
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { parseRule, serialize, validate } from "../../../../session/rules.ts"
import type { EntryCondition, Rule } from "../../../../session/types.ts"
import { corpus as original } from "../full/install.ts"

export async function corpus() {
  const source = (await original()).filter(r => r.criteria)
  const rules: Rule[] = []
  const ids = (names: string) => names.split(" ").map(s=>"la-"+s)
  function branch(name:string, parents:string, match:string, when?: EntryCondition) {
    rules.push({id:"la-"+name, parents:parents ? ids(parents) : undefined,
      match, when, body:"", evidence:when ? undefined : ["prompt"]})
  }
  function instruction(name:string, parents:string, match:string) {
    const rule = source.find(r=>r.id==="la-"+name)
    if (!rule) throw Error(name)
    rules.push({...rule,parents:ids(parents),match})
  }
  const signal = (name:string, ...signals:string[]) =>
    branch(name, "", "", {any:signals.map(signal=>({signal}))})

  // Entry by request and entry by observation converge on the same leaves.
  // The latter receive full ordered evidence only when their event occurs.
  signal("invitation","practice-invited")
  signal("lead","practice-leads","practice-record","practice-conflict")
  signal("documented","practice-ready")
  signal("correction","artifact-draft","artifact-approval","artifact-candidate","artifact-conflict","artifact-miss","artifact-exception","artifact-false-positive")
  signal("objection","practice-revise")
  signal("compare-history","history-seeds")
  signal("organize","session-maintenance")
  signal("overlap","artifact-maintenance")
  branch("completed", "", "", {success:true})
  branch("examined", "completed","A successful read or write has just made a lint-anything rule available for work the user requested. Preparing to test it counts. Exclude reading solely for explanation or inspection.")
  branch("file-ready", "examined","A requested file rule check can now be prepared using the successful read or write. Preparation does not authorize execution.")
  branch("session-ready", "examined", "A draft rule for agent behavior and the examples needed for review are now available.")
  branch("replayed", "completed", "", {operation:"lint-anything replay"})
  branch("reviewed", "completed", "", {operation:"lint-anything review"})
  branch("measured", "completed", "", {operation:"lint-anything score"})

  branch("operate", "", "Using lint-anything itself, running a check, interpreting the CLI, accessing captured decisions or setting up a project.")
  branch("report", "operate", "Opening a lint-anything dashboard or exploring impact and decision traces.")
  instruction("use-dashboard","report","The user needs the dashboard, its private URL, trace controls, an impact metric or trace replay.")
  branch("command", "operate", "Installing or invoking lint-anything or understanding project scan results, costs or configuration.")
  instruction("use-config","command","Installation, missing dependency, minimum runtime, connecting the decision provider or troubleshooting credentials is requested.")
  instruction("use-cache","command","The user explicitly requests costs, measured usage or clearing or bypassing cached results.")
  instruction("use-run","command reviewed","A full project check, troubleshooting its invocation, interpreting output, exit status or acting on a finding is needed now. Exclude isolated draft testing.")
  instruction("use-fixes","command","A stop continuation or reporting the agent's own verified fixes with the check identifier is at issue.")

  branch("author", "", "Developing lint-anything checks on project content or learning a reusable convention from repository guidance or corrections. Exclude expectations of agent actions.")
  branch("discover","author","The human is onboarding rules from repository conventions, including implementation from a shortlist.")
  instruction("files-discovery","discover","Find, shortlist or implement initial checks from project guidance or existing code. Exclude conversation history and learning from past agent sessions.")
  branch("feedback","author correction","A concrete correction, approval or objection about what belongs in project code can teach a policy.")
  instruction("files-capture","feedback","The current task needs preservation of original working revisions or a decision whether to learn from actual feedback.")
  instruction("files-candidate","feedback","The user needs a pending file convention recorded, disputed, checked for independent support or promoted.")
  branch("policy","author","Writing or changing the contents or structure of a file policy, including how its selector gathers evidence.")
  instruction("files-draft","policy","The user needs Markdown, rule wording, whole-file logic, criteria or allowed cases.")
  branch("selector","policy","The task concerns selector implementation, data formats or how selection runs.")
  instruction("files-scope","selector","When should a project selector run in a session, how should parents restrict it, or how are those paths verified?")
  instruction("files-shell","selector","Debugging shell failures, pipelines, empty output, environment, or selector execution.")
  instruction("files-media","selector","The items being selected include images, audio or video.")
  instruction("files-structure","selector","The task needs structured syntax, statement or function boundaries, or the bundled source selection utilities.")
  instruction("files-select","selector","The user needs selector items, emitted fields, JSONL, locations, non-file evidence or model-visible context.")

  branch("validate","","Testing a lint-anything file policy, resolving an incorrect finding, measuring accuracy, or reviewing and maintaining project rules.")
  branch("examples","validate","Verifying a file draft on examples, handling an incorrect lint finding or improving a selector or verdict.")
  instruction("verify-optimize","examples","An incorrect lint verdict or missed breach needs diagnosing or improving by changing the file rule or selector. Exclude requests solely for example syntax, rollback or shell help.")
  instruction("verify-replay","examples file-ready","File-rule replay is needed for preparing a requested test after a successful read, writing example data, checking a disputed finding, or executing suites. Wait for any required read. Giving instructions is not execution. Exclude scoring labeled data, session rules and inspection alone.")
  branch("labels","validate measured","The request needs measurement on labeled data or comparison of candidate performance.")
  instruction("verify-labels","labels","The task concerns building label data, deciding what to label, disagreements, split construction or item overlap.")
  instruction("verify-score","labels","Comparing file rule accuracy on labeled data, deciding from a test interval, or running a scoring command.")
  branch("publication","validate feedback replayed reviewed","The task is about adopting, promoting, combining or undoing a file check, including the source of the rule, feedback provenance and helper inputs.")
  instruction("verify-review","publication","The task needs the review helper for a file rule, including provenance, candidate promotion, review after testing, merges or reversals.")
  instruction("verify-overlap","publication overlap","Investigate possible duplicate file rules or decide whether a consolidation is appropriate.")

  branch("past","","Learning lint-anything practices from historical agent conversations or investigating the history import process.")
  branch("access","past","Planning access, consent, import, or determining how exchanges and context are extracted.")
  instruction("history-consent","access","The user needs scope and consent before reading, sharing or expanding the requested history.")
  instruction("history-discovery","access","Run or explain the first discovery pass, helper inputs, worktree coverage or import limits.")
  instruction("history-context","access","The user needs supported export formats, treatment of annotations, pairing of tool outcomes or counts of missing context.")
  instruction("history-corroborate","past compare-history","The history helper just reported history-seeds, or the user requests help checking support, duplicates, exceptions or contradictions across past sessions. This prepares corroboration and grants no permission to expand scope.")

  branch("practices","","Learning, checking or managing lint-anything rules about how the agent works or responds, including live invitations and pending practices.")
  branch("collect","practices","Processing feedback, a hook invitation, an objection or candidate support about agent conduct.")
  instruction("session-live","collect invitation","An invitation to separate observable methods from a current request has arrived, or the human asks how the agent should extract them.")
  instruction("session-record","collect lead","A practice lead or conflicting feedback on a pending session practice needs to be recorded, or the human asks how to record one. Exclude file rules and seeking consent for history.")
  instruction("session-dispute","collect objection","An existing rule about the agent's behavior is challenged, waived, narrowed or corrected.")
  branch("design","practices documented","Writing the logic, criteria or examples of an agent behavior rule or preparing its verification. Exclude repository content checks and feedback collection.")
  instruction("session-draft","design","Write or correct the match and obligation of a rule about agent behavior. Does not apply to project file rules, collecting feedback or changing routing alone.")
  instruction("session-timing","design","An agent rule needs timing, ordering, guards, or distinguishing a proposal from a recorded result.")
  instruction("session-examples","design","The user needs example traces, event order, boundary cases or expected labels for a session rule.")
  instruction("session-review","design documented session-ready","A recorded practice is ready for verification (practice-ready), a draft agent-behavior rule has examples ready to test, or the human wants instructions for verifying or activating one. File policy checks use other helpers.")
  instruction("session-maintenance","practices organize","Reorganizing the matching graph of session rules, changing parent paths, or responding to a maintenance offer. Includes preserving shared descendants.")

  if (rules.filter(r=>r.criteria).length!==source.length) throw Error("Incomplete translation")
  const result = rules.map(r=>parseRule(r.id,serialize(r))).sort((a,b)=>a.id<b.id?-1:1)
  validate(result)
  return result
}

export async function install(root:string) {
  const target = join(root, ".lint-anything/session")
  await mkdir(target,{recursive:true})
  for (const rule of await corpus())
    await writeFile(join(target,rule.id+".md"),serialize(rule),{flag:"wx"})
}
