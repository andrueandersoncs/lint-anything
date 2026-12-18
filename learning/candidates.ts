import { record } from "./catalog.ts"
import { capture } from "../timeline/trace.ts"

await capture("candidate", record)
