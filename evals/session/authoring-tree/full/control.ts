// The historical control includes the original references in sorted order,
// followed by the two thin-routes examples. Both revisions used the same examples.
import { files } from "../../conversion/sources.ts"
import { fullControl } from "../decision.ts"

type Document = [string, string]
const root = "skills/lint-anything/"
export async function documents(read: (name: string) => Promise<string>): Promise<Document[]> {
  const docs: Document[] = []
  for (const name of files.filter(name => name.startsWith(root)))
    docs.push([name.slice(root.length), await read(name)])
  for (const name of ["examples/thin-routes.json", "examples/thin-routes.md"])
    docs.push([name, await fullControl(root + name)])
  return docs
}

export const render = (docs: Document[]) => docs.map(([name, text]) => name + "\n" + text).join("\n")
