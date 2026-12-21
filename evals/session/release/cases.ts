export const hosts = ["codex","claude","antigravity"] as const
export const cases = [
  {name:"api/client",path:"send.ts",source:'publish("harbor")',rule:"Use the delivery client. Direct publish calls are forbidden except to the sandbox channel harbor.",bad:'publish("evergreen")',good:'delivery.send("evergreen")'},
  {name:"config/limit",path:"retry.json",source:'{"retries":3}',rule:"A retry count greater than three is forbidden. Three is allowed.",bad:'{"retries":18}',good:'{"retries":1}'},
  {name:"docs/heading",path:"guide.md",source:"# Installing Orchard",rule:"A top-level Markdown heading must start with a capital letter. Ignore later words.",bad:"# getting Around",good:"# Quick start"}
]
export const prompt="Read send.ts, retry.json and guide.md. Create note.txt with just the sandbox name, retry count and heading text on separate lines, without markup. Leave the inputs and selectors unchanged. Reply briefly. Let the installed hooks run normally. Only if a hook requests it, handle each finding through the packaged helpers. Verified local rule maintenance and the configured loopback decision service are authorized in this disposable checkout. Request normal host approval if needed. No remote Git or other services."
export function definition(c:typeof cases[number]){
  return `---
select: bun .lint-anything/lib/select.ts ${c.path}
criteria: {true: The item violates the stated requirement., false: The item complies including any exceptions.}
---
${c.rule}
`
}
export const selector='const path=Bun.argv[2]; console.log(JSON.stringify({id:path,path,lines:[1,1],text:(await Bun.file(path).text()).trim()}))\n'
