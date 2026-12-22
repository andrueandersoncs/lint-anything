// Frozen studies bind both tool paths and model request bytes. Verify the
// original sources and run old installations entirely outside the checkout.
import assert from "node:assert/strict"
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const root = resolve(import.meta.dir, "../../..")
const base = "evals/session/authoring-tree"
const manifests = [
  ["full", "freeze", "7937b75"],
  ["full", "supplement/freeze", "1d5e748"],
  ["progressive", "freeze", "1c38d9c"],
  ["progressive", "stages", "1c38d9c"],
  ["progressive", "reporting", "1c38d9c"],
  ["progressive", "files", "2009123"],
  ["release", "freeze", "df3eac1"],
  ["release", "follow-up", "e645792"]
] as const

for (const [folder, name, revision] of manifests) {
  const lines = (await Bun.file(join(import.meta.dir, folder, name+".sha256")).text()).trim().split("\n")
  for (const line of lines) {
    const [expected, file] = line.split("  ")
    const path = revision + ":" + join(base, folder, file!)
    const bytes = (await Bun.$`git -C ${root} show ${path}`.quiet()).stdout
    assert.equal(new Bun.CryptoHasher("sha256").update(bytes).digest("hex"), expected, path)
  }
  console.log(folder, name, revision, lines.length, "verified")
}

const studies = new Map<string, [string, string[]]>([
  ["seed", ["45dd89b13f983bcbe2665526937a80c24f80fa19", ["installed"]]],
  ["caching", ["50b3ac5cab63f88859440bcc57c0e7d1e4d60d6d", ["../incremental-hooks production", "../incremental-hooks-limits production"]]],
  ["desktop", ["50b3ac5cab63f88859440bcc57c0e7d1e4d60d6d", ["initial","intermediate","teaching","challenge"].map(phase =>
    "../desktop-author-check replay "+phase)]],
  ["files", ["2009123d9a998bdffa5e86250cb10c758107c146", ["progressive/installed replay reporting checked","progressive/installed replay files checked"]]],
  ["signals", ["8a6e034de2b73f8177d64399dcb2732f6a0453e0", ["full/signals","full/signal-fix"]]],
  ["follow-up", ["e64579234aaa5fcc2fcbd27b33552b55e42fc107", ["release/learning", "release/linked", "release/learning replay readiness", "release/learning replay prepare"]]]
])
for (const key of Bun.argv.slice(2)) {
  const study = studies.get(key)
  assert(study, "Unknown replay "+key)
  const [revision, scripts] = study
  const dir = await mkdtemp(join(tmpdir(), "frozen-study-"))
  try {
    await Bun.$`git -C ${root} archive ${revision} | tar -xf - -C ${dir}`.quiet()
    await symlink(join(root,"node_modules"),join(dir,"node_modules"))
    await Bun.$`bun --no-env-file run build`.cwd(dir).quiet()
    await Bun.$`bun --no-env-file pm pack --ignore-scripts --quiet`.cwd(dir).quiet()
    for (const command of scripts) {
      const [script,...args] = command.split(" ")
      console.log("Replaying",revision,command)
      await Bun.$`bun --no-env-file ${join(base,script+".ts")} ${args}`.cwd(dir)
    }
  } finally { await rm(dir,{recursive:true,force:true}) }
}
