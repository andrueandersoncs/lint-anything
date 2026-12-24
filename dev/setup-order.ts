// On a clean installation keep the verified starter batches. On an upgrade
// the consumer owns the existing positions. Append only the new nodes.
import { lstat, readdir } from "node:fs/promises"
import { basename, dirname, join } from "node:path"
import { assignPositions, orderFile, placeUpdates, questionOrder } from "../session/question-order.ts"
import { parseRule, validate } from "../session/rules.ts"
import type { Rule } from "../session/types.ts"

export { orderFile }

export async function starterOrder(additions: {name:string, contents:string | Uint8Array}[], source?:string,
  unchanged = new Set<string>()) {
  const updates = additions.filter(item => item.name.endsWith(".md")).map(({name,contents}) =>
    parseRule(basename(name,".md"), String(contents)))
  const replacing = new Set(updates.map(rule => rule.id))
  const directory = dirname(orderFile)
  const before: Rule[] = []
  // A partial installation can have missing parents. Read the individual
  // nodes before adding their replacements, without validating a partial graph.
  for (const name of (await readdir(directory)).sort()) {
    if (!name.endsWith(".md")) continue
    const id = basename(name,".md")
    const path = join(directory,name)
    const stat = await lstat(path)
    if (!stat.isFile() || stat.size > 32768) throw Error("Invalid session rule file " + path)
    const text = await Bun.file(path).text()
    try {
      before.push(parseRule(id,text))
    } catch (error) {
      // Only a known, unedited starter may be replaced despite retired syntax.
      if (!replacing.has(id)) throw Error(`${path}: ${error instanceof Error ? error.message : "Invalid rule"}`)
    }
  }
  // The hook loads a single graph. An edited child can parse by itself
  // but be incompatible with its upgraded parent.
  const kept = before.filter(rule => !replacing.has(rule.id))
  const next = [...kept, ...updates]
  validate(next)
  if (source===undefined && kept.every(rule => unchanged.has(rule.id))) {
    const shipped = await Bun.file(join(import.meta.dir,"starter-order.json")).text()
    assignPositions(next,shipped)
    return questionOrder(next)
  }
  assignPositions(before, source)
  placeUpdates(before, updates)
  return questionOrder(next)
}
