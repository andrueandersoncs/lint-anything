// The same two reference files are read by the installed skill after detection.
const reference = (name: string) =>
  Bun.file(import.meta.dir + "/../../skills/lint-anything/references/" + name + ".md").text()

export const drafting = (await reference("drafting")).trim()
export const wholeFile = (await reference("whole-file")).trim()
export const frameRule = (rule: string) => wholeFile + "\n\n" + rule
