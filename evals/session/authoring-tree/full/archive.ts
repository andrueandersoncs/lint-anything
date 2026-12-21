// This study measured the old guidance selector. Its recorded requests
// cannot exercise today's selector. Replay the original code against the
// checked-in observations and keep current qualification in retirement/.
import { mkdtemp, rm, symlink, copyFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const revision="7937b757d8db449c13d9ee7a648a4d44a2b7f912"
const dir="evals/session/authoring-tree/full"
export async function reproduce(scripts:string[]) {
  console.log("Replaying archived selector",revision,scripts)
  const root=await mkdtemp(join(tmpdir(),"lint-pre-migration-"))
  try {
    await Bun.$`git archive ${revision} | tar -x -C ${root}`.quiet()
    await symlink(resolve("node_modules"),join(root,"node_modules"))
    for(const file of ["authors","routing","blind","deliveries","native","native-scores","native-followup","native-followup-scores"]) {
      const name=join(dir,file+".json")
      await copyFile(name,join(root,name))
    }
    await Bun.$`bun --no-env-file run build`.cwd(root).quiet()
    await Bun.$`bun --no-env-file pm pack --ignore-scripts --quiet`.cwd(root).quiet()
    for(const script of scripts) {
      await Bun.$`bun --no-env-file ${dir+"/"+script+".ts"}`.cwd(root)
    }
  } finally {
    await rm(root,{recursive:true,force:true})
  }
}
if (import.meta.main) await reproduce(["run","native","native-followup"])
