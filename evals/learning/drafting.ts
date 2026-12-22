// This evaluation supplies the longer reference material directly.
const reference = (name: string) =>
  Bun.file(import.meta.dir + "/../../docs/manual/" + name + ".md").text()

export const drafting = (await reference("drafting")).trim()
export const wholeFile = (await reference("whole-file")).trim()
export const frameRule = (rule: string) => wholeFile + "\n\n" + rule
