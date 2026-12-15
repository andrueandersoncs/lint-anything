import { choose } from "./compare.ts"
import { output } from "./data.ts"
import { hash } from "./model.ts"
import { rates, score } from "./score.ts"
import { methods, writeDrafts, type Method } from "./write.ts"

const snapshot = await writeDrafts()
const results = new Map<Method, ReturnType<typeof rates>>()
for (const method of methods) results.set(method, rates(await score(snapshot, method, "dev")))
const winner = choose(results)
const selection = { winner, fingerprint: hash(JSON.stringify(snapshot)), dev: Object.fromEntries(results) }
await Bun.write(output + "/selection.json", JSON.stringify(selection, null, 2))
console.log("Selected on development files", winner)
