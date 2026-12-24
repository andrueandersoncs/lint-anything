// Rebuild a dashboard journal in memory from the recorded branch experiment.
// Verify against the actual provider digests, then compare using the same
// backend as the installed viewer. No keys or external requests.
import { replayBeforeScenarios } from "./recorded-context.ts"
await replayBeforeScenarios(import.meta.path)
