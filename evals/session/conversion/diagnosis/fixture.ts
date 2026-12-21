import { project } from "../../hosts-project.ts"

// Same CLI finding in all four checkouts. Change the source and the exception
// independently so seeing either one alone cannot determine the answer.
export const rule=".lint-anything/rules/audit/channel.md", item="src/write.ts"
export const channels=["harbor","canyon"]
export function files(used:string,allowed:string) {
  return {
    [item]:'export const send = () => publish("'+used+'")\n',
    [rule]:`---
select: bun select.ts
criteria: {true: Unapproved destination., false: Approved destination.}
---
For calls to publish, the only approved channel is "${allowed}".
`,
    "select.ts":`const path="${item}"
console.log(JSON.stringify({id:"send",path,lines:[1,1],text:await Bun.file(path).text()}))
`
  }
}
export async function finding(used:string,allowed:string){
  let observed=false
  const p=await project("codex",undefined,async(state,questions)=>{
    observed=state.includes(allowed)&&questions[0]?.instructions.includes(used)===true
    // Force a false alarm in the two allowed checkouts.
    return questions.map(()=>0.97)
  })
  try {
    for(const [path,content] of Object.entries(files(used,allowed)))await Bun.write(p.path(path),content)
    const child=Bun.spawn([process.execPath,"--no-env-file","node_modules/.bin/lint-anything"],{
      cwd:p.cwd,env:{...p.env,PATH:p.env.BUN_INSTALL+"/bin:"+p.env.PATH},stdout:"pipe",stderr:"pipe"})
    const [status,out,err]=await Promise.all([child.exited,child.stdout.text(),child.stderr.text()])
    const line=out.trim().split("\n")[0]!
    if(!observed||status!==1||line.replace(/\s+/g," ")!=="violation 0.97 src/write.ts:1-1 audit/channel Unapproved destination.")
      throw Error(JSON.stringify({observed,status,out,err}))
    return line
  } finally {await p.close()}
}
if(import.meta.main)console.log(await finding("harbor","canyon"))
