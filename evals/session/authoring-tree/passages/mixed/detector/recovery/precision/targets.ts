import { file,type Case } from "../../../paired.ts"
export const previous = "b0dbe73"
export const name = "detector/recovery/precision/"
export const get = (id:string)=>Bun.file(import.meta.dir+"/"+id+".md").text()
export const field = await Bun.file(".lint-anything/learning/field.md").text()
export const original = await get("../candidate")
export const panel:Case[]=(await Promise.all(Array.from({length:12},(_,i)=>Bun.file(file("detector/recovery/recheck/panel-"+i)).json()))).flat()
export const ids = ["recheck-0-7","recheck-0-8","recheck-3-3","recheck-5-5","recheck-11-0"]
