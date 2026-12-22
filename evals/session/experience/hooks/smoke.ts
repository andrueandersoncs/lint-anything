import { smoke, graph } from "./plan.ts"
import { session } from "./native.ts"
if (Bun.argv[2] !== "live") throw Error("Use live for a fresh disposable session")
const sample = await session({ task: smoke, arm: "observe", rules: graph("observe") }, Bun.argv[3] !== "normal")
console.log(JSON.stringify(sample, null, 2))
