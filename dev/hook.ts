import "./model.ts"
import { useDevelopmentGraph } from "../session/rules.ts"

useDevelopmentGraph()
// Keep the agent in argv[2], just like the installed commands.
switch (Bun.argv[3]) {
  case "prompt": await import("../learning/prompt.ts"); break
  case "tool": await import("../session/tool.ts"); break
  case "stop": {
    const { runStop } = await import("../learning/check.ts")
    await runStop().catch(() => {})
    break
  }
  default: throw Error("Unknown development hook")
}
