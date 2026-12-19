// Overlay the exact same scenarios and labels on two engine versions.
// The local suite supplies a reference commit. A standalone run defaults to HEAD.
import { cp, mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { resolve, join } from "node:path"
import { report } from "./journeys.ts"
import * as candidate from "./run.ts"

const base = Bun.argv[2] ?? "HEAD"
if (!/^(?:HEAD|[a-f0-9]{40})$/.test(base)) throw Error("Expected a commit")
const sha = (await Bun.$`git rev-parse --verify ${base}`.quiet()).text().trim()
const root = await mkdtemp(join(tmpdir(),"session-reference-"))
try {
  console.log("Reference engine",sha)
  await Bun.$`git archive ${sha} session learning timeline src package.json | tar -x -C ${root}`.quiet()
  await symlink(resolve("node_modules"),join(root,"node_modules"))
  await cp(resolve("evals/session"),join(root,"evals/session"),{recursive:true})
  const prior: typeof candidate = await import(join(root,"evals/session/regression/run.ts"))
  const collect = async (engine: typeof candidate) => [...engine.observations,...await engine.longReply()]
  if (!report(await collect(candidate),await collect(prior))) process.exitCode=1
} finally {
  await rm(root,{recursive:true,force:true})
}
