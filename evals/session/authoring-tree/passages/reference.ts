// Build archived hooks in a separate checkout so historical comparisons
// remain reproducible when today's package changes.
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

export const previous = "3f0282d0897dbf19b08aa23c46787522a75b1070"
export const beforeEndorsements = "daa3780a057552a74dafa47894fa4c52b47d5170"

export async function reference(commit:string) {
  const root = await mkdtemp(join(tmpdir(),"invitation-reference-"))
  try {
    await Bun.$`git archive ${commit} session learning timeline src package.json | tar -x -C ${root}`.quiet()
    await symlink(resolve("node_modules"),join(root,"node_modules"))
    await Bun.$`bun --no-env-file build learning/prompt.ts learning/check.ts learning/confirm.ts learning/candidates.ts learning/review.ts session/tool.ts session/review-session.ts session/history.ts --entry-naming '[name].[ext]' --target=bun --minify --outdir skills/lint-anything/scripts`.cwd(root).quiet()
    return await Bun.file(join(root,"skills/lint-anything/scripts/prompt.js")).bytes()
  } finally {
    await rm(root,{recursive:true,force:true})
  }
}
export const beforeDirect = "889ce739afef18f23b7f735048473b75f4304060"
export const firstDirect = "d70b0a0d0a4dacc4379a62adf9d665297fc77ed7"

// Request ledgers from before the shared discovery graph include file
// checks even on vetoed turns. discovery/regression.ts compares both builds.
export const beforeDiscovery = "ffff6b1d93b7c28b31daaf6e5b4e52aea26ad300"
