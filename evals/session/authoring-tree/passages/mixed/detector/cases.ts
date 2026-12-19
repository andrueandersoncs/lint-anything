import {hash} from "../../../../../../session/rules.ts"
import {file,type Case} from "../paired.ts"
import {controls,variants} from "./controls.ts"
const names = ["../invites","../offers","blind","controls","confirmation","transfer","final",
  ...["direct/confirmation","direct"].flatMap(folder=>Array.from({length:12},(_,i)=>folder+"/panel-"+i))]
export const cases:Case[] = [...(await Promise.all(names.map(name=>Bun.file(file(name)).json()))).flat(), ...controls, ...variants]
if (cases.length!==836 || new Set(cases.map(c=>c.id)).size!==836) throw Error("Invalid regression set")
const identity = hash(JSON.stringify(cases))
if (identity!=="17afe49d19f2f16d") throw Error("Changed paired inputs")
