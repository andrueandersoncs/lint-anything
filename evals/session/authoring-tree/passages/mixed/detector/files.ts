// Compare every combination of the twelve file signals to the pre-migration
// detector, including both sides of its pending-proposal conflict threshold.
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join,resolve } from "node:path"
import { classify } from "../../../../../../learning/detect.ts"

const revision = "0c418f2a63da96c4cac6f0c3e2a5e953eb3d15d0"
const root = await mkdtemp(join(tmpdir(),"file-decisions-"))
try {
  await Bun.$`git archive ${revision} session learning timeline src package.json | tar -x -C ${root}`.quiet()
  await symlink(resolve("node_modules"),join(root,"node_modules"))
  const reference = await import(join(root,"learning/detect.ts"))
  let total = 0
  const actions: Record<string,number> = {}
  for (const active of [false,true]) for (const proposal of [[],[.599,.65],[.6,.649],[.6,.65]]) {
    const ids = proposal.length ? ["linked"] : []
    for (let bits=0;bits<4096;bits++) {
      const scores = [...Array.from({length:12},(_,i)=>bits & 1<<i ? .6 : .599),...proposal]
      const before = reference.classify(scores,ids,active)
      const after = await classify(scores,ids,active)
      if (!Bun.deepEquals(before,after)) throw Error(JSON.stringify({scores,active,before,after}))
      actions[after.action]=(actions[after.action]??0)+1
      total++
    }
  }
  console.log("File feedback decisions identical",total,actions)
} finally {await rm(root,{recursive:true,force:true})}
