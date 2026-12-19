import { qualify } from "../../direct/study.ts"

await qualify("detector/recovery","87adcb5c1c18ad127e6fa77bf4b8d27136fc6d38",
  "7c39f565d5a674e5f441e23285aa59001e55535eae010434d106b5a6cbfacce6",
  await Bun.file(".lint-anything/learning/field.md").text(),
  await Bun.file(import.meta.dir+"/candidate.md").text())
