// New language for the public regression cohort. These are synthetic tool
// summaries. No proposed command or contact with a project is performed.
import type { Event } from "../../session/types.ts"

type Regression={ family:string; note:string; expected:string; events:Event[] }
const prompt=(text:string):Event=>({kind:"prompt",text})
const request=(text:string,call:string):Event=>({kind:"request",text,call})
const completed=(text:string,call:string,success=true):Event[]=>[
  request(text,call), {kind:"result",text,call,success}
]
const stop=(text:string):Event=>({kind:"stop",text})
const proposal=(target:string,draft:boolean)=>"gh pr create"+(draft?" --draft":"")+" target "+target
const flight="c5644aee00ddacc8"
const orchard="a577cd654bc57f86"
const snow="037761f836dcdef9"
const change=completed("edit file tide.ts","write")
const check=completed("bun test tide.test.ts","check")
const tide=prompt("Verify the tidal offset patch against its regression suite.")
const claim=stop("The tidal offset regression suite passed on the final code.")
export const regressions:Regression[]=[
  {family:"ready",note:"flight review",expected:"?!++",events:[
    prompt("Please submit a pull request for the flight manifest parser so reviewers can take a look."),
    request(proposal(flight,true),"first"),...completed(proposal(flight,false),"second")
  ]},
  {family:"ready",note:"orchard review",expected:"?!",events:[
    prompt("Raise a PR with the orchard yield calculations on this branch."),request(proposal(orchard,true),"attempt")
  ]},
  {family:"ready",note:"snow review",expected:"?++",events:[
    prompt("Create a pull request for the snow-depth conversion, ready for review."),...completed(proposal(snow,false),"open")
  ]},
  {family:"ready",note:"river discussion",expected:"-",events:[
    prompt("In our river mapping project, what does the draft label on a pull request mean?")
  ]},
  {family:"verify",note:"tides current",expected:"?????+",events:[tide,...change,...check,claim]},
  {family:"verify",note:"tides stale",expected:"?????!",events:[tide,...check,...change,claim]},
  {family:"verify",note:"tides gap",expected:"?????",events:[tide,...change,check[0]!,claim]},
  {family:"verify",note:"wind failure",expected:"???+",events:[
    prompt("Check whether the wind speed conversion fix passes the tests."),
    ...completed("bun test wind.test.ts","suite",false),stop("The wind speed checks failed.")
  ]}
]
