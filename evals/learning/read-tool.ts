// Shared first tool call for the paired benchmark and the larger feedback replay.
export function readTool(path: string, classify: boolean) {
  return {
    tools: [
      {
        functionDeclarations: [
          {
            name: "read_file",
            description: "Read the task file.",
            parameters: {
              type: "OBJECT",
              properties: {
                path: { type: "STRING", enum: [path] },
                ...(classify
                  ? {
                      action: {
                        type: "STRING",
                        description: "Which lint policy action does this feedback warrant?",
                        enum: ["create", "refine", "candidate", "skip"]
                      }
                    }
                  : {})
              },
              required: classify ? ["path", "action"] : ["path"]
            }
          }
        ]
      }
    ],
    toolConfig: { functionCallingConfig: { mode: "ANY" } },
    generationConfig: { temperature: 0 }
  }
}
