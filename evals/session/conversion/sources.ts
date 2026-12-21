// The control arm must keep the exact text the recorded agents received.
// Read both documents from the last commit before the migration.
import {mkdtemp,rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"

const root=join(import.meta.dir,"../../..")
const revision="aab9bfdaa7e05b34b1519ad298e3a1d87420036b"
const references=(await Bun.$`git -C ${root} ls-tree -r --name-only ${revision} -- skills/lint-anything/references`.quiet()).text()
export const files=["AGENTS.md","skills/lint-anything/SKILL.md",...references.split("\n").filter(s=>s.endsWith(".md")).sort()]
export async function original(file:string) {
  if (!files.includes(file)) throw Error("Unknown static source "+file)
  return (await Bun.$`git -C ${root} show ${revision+":"+file}`.quiet()).text()
}

// The conversion helper verifies paths and source revisions relative to cwd.
// Keep its reads isolated from the live project. Call only around whole runs.
export async function inOriginal<T>(work:()=>Promise<T>) {
  const cwd=process.cwd(), dir=await mkdtemp(join(tmpdir(),"original-guides-"))
  try {
    for(const file of files) await Bun.write(join(dir,file),await original(file))
    process.chdir(dir)
    return await work()
  } finally {
    process.chdir(cwd)
    await rm(dir,{recursive:true,force:true})
  }
}
