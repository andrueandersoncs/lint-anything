// Stop checks are leaves of the same graph as action and response checks.
import { runStop } from "./check.js"

await runStop().catch(() => {})
