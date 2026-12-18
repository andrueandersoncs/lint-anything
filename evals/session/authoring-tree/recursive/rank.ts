import { selections } from "./priority.ts"
import { generate } from "./plans.ts"
export const comparison = await generate(selections,await Bun.file(import.meta.dir+"/plans.json").json(),"rank-")
