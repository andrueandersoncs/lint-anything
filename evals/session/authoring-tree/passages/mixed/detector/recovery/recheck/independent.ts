import { qualify } from "../../../direct/study.ts"
await qualify("detector/recovery/recheck","b0abd53db3056b24c01486a17826287b46137953",
  "92649c10ab19662e594a7014531b8d5270c2a7e8a073ecf1c079e4916a3aae4c",
  await Bun.file(".lint-anything/learning/field.md").text(),
  await Bun.file(import.meta.dir+"/../candidate.md").text())
