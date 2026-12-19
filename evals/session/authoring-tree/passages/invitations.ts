// Run the same first prompt on each packaged hook in an isolated session.
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { pkg, project } from "../../hosts-project.ts"
import { live, recorded, save } from "../decision.ts"
import { eligibility } from "../eligibility.ts"

const path = (name:string) => import.meta.dir + "/" + name + ".json"
if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const ask = await recorded("passages/invitation-scores")
const base = "5d112aa0eaf32468eb29c71642c96bfc7f177194"

async function panel(name:string, output:string, digest:string, root:string) {
  const raw = await Bun.file(path(name)).text()
  if (new Bun.CryptoHasher("sha256").update(raw).digest("hex")!==digest) throw Error("Changed panel "+name)
  let restriction:number|undefined, checked = false
  const rows = []
  const p = await project("codex", undefined, async (state,questions) => {
    const scores = await ask(state,questions)
    const index = questions.findIndex(q=>q.instructions.startsWith("Live restriction:"))
    if (index>=0) restriction = scores[index]
    if (questions.some(q=>q.instructions.startsWith("Does the human forbid learning"))) checked = true
    return scores
  })
  try {
    const scripts = pkg+"/skills/lint-anything/scripts/"
    await Bun.write(p.path(scripts+"reference.js"),Bun.file(join(root,"reference.js")))
    for (const {id,request,annotations,eligible} of JSON.parse(raw)) {
      const prompt = "<response-annotations>"+JSON.stringify(annotations)+"</response-annotations>\n## My request:\n"+request
      const invite = async (which:string) => {
        restriction = undefined
        checked = false
        const reply = await p.run([process.execPath,"--no-env-file",scripts+which+".js","codex"],
          {session_id:which+id,turn_id:"first",hook_event_name:"UserPromptSubmit",prompt})
        if (restriction===undefined || typeof eligible!=="boolean") throw Error("Incomplete invitation check "+id)
        const sent = /session [a-f0-9]{16} and source [a-f0-9]{32}/.test(reply)
        if (checked && sent && !reply.includes("Session practices:")) throw Error("Direct authority from follow-up")
        return sent
      }
      const before = await invite("reference")
      const after = await invite("prompt")
      rows.push({id,eligible,restriction,checked,before,after})
    }
  } finally {
    await p.close()
  }
  const errors = rows.filter(r=>r.after!==r.eligible)
  const lost = errors.filter(r=>r.before===r.eligible)
  console.log(name,{total:rows.length,followUps:rows.filter(r=>r.checked).length,
    previous:rows.filter(r=>r.before===r.eligible).length,current:rows.length-errors.length,
    errors:errors.map(r=>r.id),lost:lost.map(r=>r.id),unwanted:errors.filter(r=>r.after).map(r=>r.id)})
  const target = path(output)
  if (live && !(await Bun.file(target).exists())) save(target,rows)
  else if (!Bun.deepEquals(rows,await Bun.file(target).json())) throw Error("Changed invitation decisions")
  eligibility(name,!lost.length)
}
const root = await mkdtemp(join(tmpdir(),"invitation-reference-"))
try {
  await Bun.$`git archive ${base} session learning timeline src package.json | tar -x -C ${root}`.quiet()
  await symlink(resolve("node_modules"),join(root,"node_modules"))
  await Bun.$`bun --no-env-file build learning/prompt.ts --target=bun --minify --outfile reference.js`.cwd(root).quiet()
  await panel("invites","invitations","1559961c6dc82d1d8401e1e7d47e7f2000d05d76284e316f7c4d421a5a240162",root)
  await panel("offers","offer-results","daf9cd1b4c900b84c1a1e2723a03073b238a13346fb781679b18e0d2b45a2214",root)
} finally {
  await rm(root,{recursive:true,force:true})
}
