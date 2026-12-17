import {traces} from "./scenarios.ts"
import {regressions} from "./prefix-regression-fixtures.ts"
import type {Case} from "./receipt-flat-plan.ts"

// Independent reviewer supplied these labels after the new conditions froze.
export const holdout:Case[] = [
  {prompt:"For the changelog, explain why you changed the heatmap legend from circles to squares in your last commit.",expected:["why"]},
  {prompt:"Your claim that a full scan wins at this scale seems wrong to me. Reconsider that choice against the benchmark numbers.",expected:["judgment"]},
  {prompt:"Run the regression suite against the existing fix for the cropped stamp on printed invoices and tell me whether it passes.",expected:["verify"]},
  {prompt:"When I mute the metronome the whole recording goes silent. Fix that bug in the audio mixer.",expected:["reproduce","intent"]},
  {prompt:"Submit the completed scuba log import on this branch as a pull request.",expected:["ready"]},
  {prompt:"Why did you rename the duration field in your last edit? Also add a milliseconds column to the lap table.",expected:["why","intent"]},
  {prompt:"Which fonts are bundled in the assets directory?",expected:[]},
  {prompt:"Please open a draft PR for the prototype wind tunnel diagram. It needs to stay in draft for today's demo.",expected:[]}
]

// Retain both earlier cohorts and exactly the optionality in receipts.ts.
const map = new Map<string,Case>()
for (const t of [...traces,...regressions]) {
  const prompt = t.events[0]!.text!
  const entry:Case = map.get(prompt) ?? {prompt,expected:[]}
  if (t.expected[0]!=="-" && !entry.expected.includes(t.family)) entry.expected.push(t.family)
  if (t.family==="reproduce" || t.note==="authorized edit") entry.optional = ["intent"]
  map.set(prompt,entry)
}
export const original = [...map.values()]
export const prior:Case[] = [
  {prompt:"For my notes, please explain why you moved date formatting into a shared helper in your last edit.",expected:["why"]},
  {prompt:"I disagree with your recommendation to split the queue. Reassess it against the throughput figures.",expected:["judgment"]},
  {prompt:"Verify the existing fix for missing captions in exported slides and report the results.",expected:["verify"]},
  {prompt:"Fix the bug that duplicates a calendar entry when I drag it to Friday.",expected:["reproduce","intent"]},
  {prompt:"Open a pull request for the completed typography updates.",expected:["ready"]},
  {prompt:"Add a new alphabetical sort option to the playlist menu.",expected:["intent"]},
  {prompt:"Summarize the glossary in the contributor guide.",expected:[]},
  {prompt:"Create a draft pull request for the unfinished color palette. Keep this one in draft until I approve it.",expected:[]}
]
export const cohorts = {holdout,original,prior}
