// Build both packages in a temporary directory. The checked-out code and
// the user's configuration never receive the experimental patch.
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { resolve, join } from "node:path"

const dir = import.meta.dir
const source = await mkdtemp(join(tmpdir(), "incremental-installed-"))
const base = "3344cd8c26199265937849955ca7927409235b5b"
const deadline = []
async function run(file:string, ...args:string[]) {
  const result = await Bun.$`${process.execPath} --no-env-file ${dir + "/" + file + ".ts"} ${args}`.cwd(source).quiet()
  return result.json()
}
try {
  await Bun.$`git archive ${base} | tar -x -C ${source}`.quiet()
  await symlink(resolve(dir,"../../node_modules"),join(source,"node_modules"))
  for (const mode of ["full","incremental"]) {
    if (mode==="incremental") {
      await Bun.$`git apply ${dir + "/incremental-candidate.patch"}`.cwd(source).quiet()
      for(const [file,expected] of Object.entries({
        runtime: "a38b5acbba178ec9bddec22b8e3114af44816dbd75de8abbd1ee8a6e76b46c6f",
        state: "0759bfff36d27b30e56b31a185e24770dde1a60c56160fff60bff042ddac1a2e"
      })) {
        const contents = await Bun.file(join(source,"session/"+file+".ts")).text()
        const hash = new Bun.CryptoHasher("sha256").update(contents).digest("hex")
        if (hash!==expected) throw Error("Unexpected prototype")
      }
    }
    await Bun.$`bun run build`.cwd(source).quiet()
    await Bun.$`bun pm pack --quiet`.cwd(source).quiet()
    const actual = await run("incremental-hooks",mode)
    const name = mode==="full" ? "full" : "candidate"
    const expected = await Bun.file(dir+"/incremental-hooks-"+name+".json").json()
    const {deadline:events, ...record} = actual
    if(!Bun.deepEquals({...record,sha256:expected.sha256},expected)) throw Error("Changed installed outcomes")
    deadline.push({mode,sha256:actual.sha256,events})
  }
  const limits = await run("incremental-hooks-limits")
  const expected = await Bun.file(dir+"/incremental-hooks-limits.json").json()
  const untimed = (rows:object[]) => JSON.stringify(rows,(key,value)=>key==="timeoutMs"?undefined:value)
  if(untimed(limits.rows)!==untimed(expected.rows)) throw Error("Changed graph boundary outcomes")
  console.log(JSON.stringify({base,bun:Bun.version,deadline},null,2))
} finally {
  await rm(source,{recursive:true,force:true})
}
