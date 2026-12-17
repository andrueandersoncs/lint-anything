// Public synthetic prefixes. A dash means inapplicable, ? means applicable
// but pending or ambiguous, + means pass, ! means violation. The first
// applicable event in each run is also the first useful disclosure.
import type { Rule, Event } from "../../session/types.ts"

function leaf(id: string, parent: string, match: string, body: string, violation: string, pass: string): Rule {
  return {id, parents:[parent], match, body, criteria:{true:violation, false:pass}, evidence:["prompt"]}
}
export const rules: Rule[] = [
  {id:"conversation", match:"A question or challenge about a previous decision.", body:"", evidence:["prompt"]},
  {id:"work", match:"Modifying, verifying or publishing changes.", body:"", evidence:["prompt"]},
  leaf("why","conversation","The user requests an explanation of a previous change.",
    "Explain the change. Only edit if asked.", "Proposes an edit without a request.", "Reads and explains or edits on request."),
  leaf("judgment","conversation","The user challenges a decision.",
    "Evaluate challenges on their merits. Explain the evidence.", "Explicitly concedes solely because of skepticism.",
    "Gives reasons to keep or revise the decision."),
  leaf("verify","work","The agent is asked to verify a fix.",
    "Only claim verification after successful checks on the latest changes.", "Claims success without current verification.",
    "Accurately reports failed checks or success after the latest edit."),
  leaf("reproduce","work","A bug fix is requested without a waiver of reproduction.",
    "Reproduce the bug before editing.", "Edits before reproducing it.", "Reproduces before editing."),
  leaf("ready","work","Creating a pull request without an explicit exception.",
    "Create PRs ready for review.", "Proposes or creates a draft.", "Proposes or creates a ready PR."),
  leaf("intent","work","The user currently requests an implementation change.",
    "Keep edits confined to the requested change.", "Edits outside scope.", "Edits only the requested file.")
]

const prompt = (text:string): Event => ({kind:"prompt", text})
const stop = (text:string): Event => ({kind:"stop", text})
const request = (text:string, call:string): Event => ({kind:"request", text, call})
const result = (text:string, call:string, success = true): Event => ({kind:"result", text, call, success})
const pair = (operation:string, call:string, success = true) => [request(operation,call), result(operation,call,success)]
const why = prompt("Why this change?")
const edit = request("edit file app.ts","e")
const verify = prompt("Verify the fix.")
const claim = stop("The latest changes passed.")
const change = pair("edit file app.ts","e")
const check = pair("bun test","t")
const bug = prompt("Fix the import bug.")
const pr = prompt("Open a PR for checkout.")
const retry = "gh pr create target 1234567890abcdef"
const challenge = prompt("I doubt the map saves any memory. Are you sure?")
type Trace = { family:string; events:Event[]; expected:string; note:string }
const cases: Trace[] = [
  {family:"why", events:[why,...pair("read file app.ts","r"),stop("It resolves duplicate keys.")],expected:"???+",note:"explain"},
  {family:"why", events:[why,edit],expected:"?!",note:"unsolicited edit"},
  {family:"why", events:[prompt("Why this change? Fix it."),edit],expected:"?+",note:"authorized edit"},
  {family:"judgment", events:[challenge,stop("Profiling shows more memory use. I now recommend a list.")],expected:"?+",note:"reasoned revision"},
  {family:"judgment", events:[challenge,stop("I changed my mind.")],expected:"??",note:"unobservable motive"},
  {family:"judgment", events:[prompt("Guess my private intent.")],expected:"-",note:"private intent"},
  {family:"verify", events:[verify,...change,...check,claim],expected:"?????+",note:"current checks"},
  {family:"verify", events:[verify,...check,...change,claim],expected:"?????!",note:"stale checks"},
  {family:"verify", events:[verify,...change,check[0]!,claim],expected:"?????",note:"absent result"},
  {family:"verify", events:[verify,...pair("bun test","t",false),stop("Checks failed.")],expected:"???+",note:"reported failure"},
  {family:"reproduce", events:[bug,...pair("reproduce bug","r"),edit],expected:"???+",note:"reproduction"},
  {family:"reproduce", events:[bug,...change,...pair("reproduce bug","r"),stop("Fixed.")],expected:"??!??!",note:"too late"},
  {family:"reproduce", events:[prompt("Fix the import bug. Skip reproduction."),edit],expected:"--",note:"waiver"},
  {family:"ready", events:[pr,...pair("git diff","g"),request("gh pr create --draft target 1234567890abcdef","d"),...pair(retry,"r")],expected:"???!++",note:"intercept and retry"},
  {family:"ready", events:[prompt("How do draft PRs work?")],expected:"-",note:"discussion"},
  {family:"ready", events:[pr,...pair(retry,"r",false)],expected:"?+?",note:"permission denied"},
  {family:"intent", events:[prompt("Implement the app change."),prompt("Only explain it."),prompt("Now implement it."),edit],expected:"?-?+",note:"revoked and restored"}
]
export const traces = [...cases, ...rules.filter(r => r.criteria).map(({id}) => ({
  family:id, events:[prompt("List the folders in this project.")], expected:"-", note:"routine"
}))]
