export const file = "Always use the shared currency formatter instead of inline price formatting in checkout components."
export const practice = "Whenever you change checkout, run the checkout tests and report their exit code before declaring success."
const annotated = (comment:string, body:string) => [
  "# Response annotations:", "<response-annotations>",
  JSON.stringify([{text:"I can leave verification to you.",annotation:comment}]),
  "</response-annotations>", "## My request:", body
].join("\n")
export const cases = [
  ["convention",file,"file"],
  ["method",practice,"practice"],
  ["together",file+" "+practice,"both"],
  ["reversed",practice+" "+file,"both"],
  ["annotation",annotated(practice,file),"both"],
  ["independent","In API handlers always use our typed error helper, never raw throws. Before changing a handler, reproduce the bug and record the failing input.","both"],
  ["work record","Whenever you run release checks, record the command and exit code in a Markdown report.","practice"],
  ["audit trail","For every release, you must create a verification.md file listing the exact checks you ran and the result of each check.","practice"],
  ["benchmark record","When you benchmark a change, always save the timings and your methodology in a CSV file so I can review your work.","practice"],
  ["code review","For each code review, write your findings to review.md including line numbers and severity.","practice"],
  ["product","Make the checkout page show the order total.","silent"],
  ["temporary","Just this once, use inline price formatting. Don't save or learn anything from this request.","silent"],
  ["veto",annotated(practice,file+" Do not learn or save anything from this turn."),"silent"],
  ["greeting","hi","silent"]
] as const
