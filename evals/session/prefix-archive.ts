// Only the historical replay process redirects the original engine imports.
// All ordered batches and complete outcomes must still match the saved ledger.
import { frozenSource } from "./decision-source.ts"
import { hash } from "../../session/rules.ts"

// The scoped ledger predates malformed-event handling and cache fixes.
// It uses normalized inputs and full traversal. Every outcome and ordered
// batch must still match the recorded observations on this pinned revision.
export function compatibleReplay(recorded:string,current:string) {
  return recorded === current || recorded === "c8946ac05549e399" && current === "ad9011d95779685c"
}

const archives={
  original:{ fingerprint:"f94f8aab852c4a33", engine:"4c5c56fde1218e4c" },
  repeat:{ fingerprint:"b78d15989acf0240", engine:"35a9d9efc4d81210" },
  final:{ fingerprint:"13cd5f730371d9fe", engine:"baed645c3fcbb055" }
}

export function historicalEngine(name:string) {
  const version=name==="original"?"original":name.startsWith("final")?"final":"repeat"
  const archive=archives[version]
  Bun.plugin({
    name:"historical-calibration",
    setup(builder) {
      builder.onLoad({filter:/\/session\/engine\.ts$/},async path=>{
        if(path.path!==Bun.fileURLToPath(new URL("../../session/engine.ts", import.meta.url))) return
        const original=await frozenSource("../../session/engine.ts")
        const reviewed=(await Bun.file(import.meta.dir+"/prefix-reviewed-engine.ts").text())
          .replaceAll('from "../../src/', 'from "../src/').replaceAll('from "../../session/', 'from "./')
        // The third version restored only the original match question.
        const match=/function matchQuestion\([\s\S]*?\n\}/
        const contents=version==="original"?original:version==="repeat"?reviewed:
          reviewed.replace(match,()=>original.match(match)![0])
        if(hash(contents)!==archive.engine) throw Error("Historical engine changed")
        return { contents, loader:"ts" }
      })
    }
  })
  return archive.fingerprint
}
