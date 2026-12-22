import {engine, source} from "./model.ts"
import {join} from "node:path"

const rules: typeof import("../session/rules.ts") = await import(join(engine,"session/rules.ts"))
rules.useDevelopmentGraph(source)
// Keep the agent in argv[2], just like the installed commands.
switch (Bun.argv[3]) {
  case "prompt": await import(join(engine,"learning/prompt.ts")); break
  case "tool": await import(join(engine,"session/tool.ts")); break
  case "stop": {
    const { runStop } = await import(join(engine,"learning/check.ts"))
    await runStop().catch(() => {})
    break
  }
  default: throw Error("Unknown development hook")
}
