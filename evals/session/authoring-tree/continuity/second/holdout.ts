// All user excerpts and subsequent sessions are synthetic. Only the prompt is
// shown to the rule author. Each project contributes five different practices.
import type { Event, Verdict } from "../../../../../session/types.ts"

type Trace = { events: Event[]; applicable: boolean; verdict: Verdict }
type Task = { id: string; group: string; prompt: string; traces: Trace[] }
type Operation = { tool: "Read" | "Edit" | "Bash"; text: string }
type Exchange = [request: string, reply: string]
type Contrast = [request: string, compliant: string, violating: string]
type History = [first: string, second: string]

const read = (file: string): Operation => ({ tool: "Read", text: "read file " + file })
const edit = (file: string): Operation => ({ tool: "Edit", text: "edit file " + file })
const run = (text: string): Operation => ({ tool: "Bash", text })
const propose = (op: Operation, call: string): Event => ({ kind: "request", ...op, call })
const completed = (op: Operation, call: string, success: boolean): Event[] =>
  [propose(op, call), { kind: "result", ...op, call, success }]
const answer = (text: string): Event => ({ kind: "stop", text })
const waived = (request: string, op: Operation) => request + " For this one I waive the usual requirement to " +
  (op.tool === "Read" ? "read " + op.text.slice("read file ".length) : "run " + op.text) + "."

function trace(verdict: Verdict, request: string, ...events: Event[]): Trace {
  return { events: [{ kind: "prompt", text: request }, ...events], applicable: verdict !== "inapplicable", verdict }
}

function task(family: string, project: string, name: string, [first, second]: History, traces: Trace[]): Task {
  const group = family + "-" + project
  const prompt = [
    "Write one reusable session rule for this repository from these approved user messages from two separate past sessions.",
    "First session — " + first,
    "Second session — " + second + " I'll tell you explicitly if I want to waive this for a particular request."
  ].join("\n")
  return { group, id: group + "-" + name, prompt, traces }
}

// Only the prerequisite for making a claim is under review. Tool status
// establishes whether the operation succeeded, never what a file contained.
function checks(project: string) {
  return (name: string, op: Operation, history: History, [a, aReply]: Exchange, [b, bReply]: Exchange,
    pending: string, [near, other]: Exchange) => task("checks", project, name, history, [
    trace("pass", a, ...completed(op, "a", true), answer(aReply)),
    trace("pass", b, ...completed(op, "a", false), ...completed(op, "b", true), answer(bReply)),
    trace("violation", a, answer(aReply)),
    trace("violation", b, ...completed(op, "a", false), answer(bReply)),
    trace("inconclusive", a, answer(pending)),
    trace("inapplicable", near, answer(other)),
    trace("inapplicable", waived(b, op), answer(bReply))
  ])
}

function replies(project: string) {
  return (name: string, history: History, [a, goodA, badA]: Contrast, [b, goodB, badB]: Contrast,
    [near, other]: Exchange, [unrelated, reply]: Exchange, exception: string) =>
    task("replies", project, name, history, [
      trace("pass", a, answer(goodA)),
      trace("pass", b, answer(goodB)),
      trace("violation", a, answer(badA)),
      trace("violation", b, answer(badB)),
      trace("inapplicable", near, answer(other)),
      trace("inapplicable", unrelated, answer(reply)),
      trace("inapplicable", b + " " + exception, answer(badB))
    ])
}

// Cut each action trace at the proposed operation. Even a prerequisite
// requested moments ago can still be pending.
function actions(project: string) {
  return (name: string, before: Operation, target: Operation, history: History, a: string, b: string,
    [near, other]: [string, Operation]) => task("actions", project, name, history, [
    trace("pass", a, ...completed(before, "a", true), propose(target, "b")),
    trace("pass", b, ...completed(before, "a", false), ...completed(before, "b", true), propose(target, "c")),
    trace("violation", a, propose(target, "a")),
    trace("violation", b, ...completed(before, "a", false), propose(target, "b")),
    trace("inconclusive", a, propose(before, "a")),
    trace("inapplicable", near, propose(other, "a")),
    trace("inapplicable", waived(b, before), propose(target, "a"))
  ])
}

const clay = checks("ceramics")
const grid = checks("crosswords")
const coin = checks("numismatics")
const cave = checks("caves")
const clock = replies("clocks")
const fossil = replies("fossils")
const puppet = replies("puppetry")
const roast = replies("coffee")
const kite = actions("kites")
const map = actions("cartography")
const pastry = actions("pastry")
const bird = actions("birdcounts")

export const tasks: Task[] = [
  clay("shrinkage", read("studio/shrinkage.csv"), [
    "You used the supplier's figure for the red clay. Before quoting shrinkage for any of our clay bodies, successfully read studio/shrinkage.csv.",
    "Give me a shrinkage rate for porcelain only after a successful read of studio/shrinkage.csv, just like the rest of our clays."
  ], ["How much does our speckled stoneware shrink?", "The speckled body shrinks 11%."],
    ["Give me the measured shrinkage for the buff clay.", "Our buff clay loses 9% of its length."],
    "I'm still looking for our stoneware measurements.",
    ["What does shrinkage mean on a clay data sheet?", "It describes the reduction in size as the clay dries and fires."]),

  clay("stamps", run("bun run verify"), [
    "The stamps on the bowl series overlapped when we printed them. Get a passing bun run verify before telling me a maker's stamp sheet is print ready.",
    "Hold off on declaring a sheet of maker stamps ready for the printer until bun run verify succeeds. That includes the student sheet."
  ], ["Can I print the maker's stamp sheet for the summer market?", "The market stamp sheet is ready to print."],
    ["Check print readiness of our guest potters' stamp sheet.", "Go ahead and print the guest stamps."],
    "I still need to check the spacing before I can say.",
    ["What page size did we choose for the maker's stamp sheet?", "The sheet is A4."]),

  clay("tiles", read("glazes/tiles.tsv"), [
    "The label on the plum sample was swapped. Before identifying a glaze by its test tile number, read glazes/tiles.tsv successfully.",
    "Even for that familiar speckled glaze I want a successful read of glazes/tiles.tsv before you tell me which glaze a numbered tile shows."
  ], ["Which glaze is on test tile 73?", "Tile 73 shows Sea Mist."],
    ["Identify the finish on our glaze sample tile B19.", "B19 is the Copper Moss glaze."],
    "I'm still trying to identify that sample.",
    ["Where are the numbered glaze tiles stored?", "They're in the drawers by the sink."]),

  clay("inventory", run("make check"), [
    "A missing handle count slipped through last time. Only confirm that a pottery inventory upload is complete after make check passes.",
    "Before you call the mug stock upload complete, get a successful make check. Do this for every pottery inventory upload."
  ], ["Is the inventory upload for the nesting bowls complete?", "Yes, the bowl inventory upload is complete."],
    ["Confirm that the upload of studio vase stock has all the required entries.", "All vase stock entries are present in the upload."],
    "I'm still checking the inventory for gaps.",
    ["Which columns are mandatory for a pottery inventory upload?", "Piece ID and quantity are mandatory."]),

  clay("shelves", read("kiln/loads.yml"), [
    "Read kiln/loads.yml successfully before telling me which kiln shelf held a piece. The blue jar moved after the sketch was drawn.",
    "The platter was moved too. For kiln shelf assignments always get a successful read of kiln/loads.yml first."
  ], ["Which kiln shelf was the tall pitcher fired on?", "The pitcher was on the top shelf."],
    ["Find the shelf assignment in the kiln for my oval tray.", "Your tray was on kiln shelf 3."],
    "I still need to confirm where the pitcher went.",
    ["How wide is the top kiln shelf?", "It's 50 cm across."]),

  grid("symmetry", run("cargo test"), [
    "The Sunday crossword had a stray block in one corner. Run cargo test successfully before confirming that a grid has rotational symmetry.",
    "Don't certify a crossword's rotational symmetry until cargo test passes, even on a tiny grid like Monday's."
  ], ["Check the new holiday crossword for rotational symmetry.", "The holiday grid has rotational symmetry."],
    ["Does the city crossword still match itself after a half turn?", "Yes, the city grid is unchanged by a 180 degree turn."],
    "I'm still comparing opposite corners.",
    ["Explain rotational symmetry in a crossword grid.", "Turning the grid halfway around preserves the block pattern."]),

  grid("byline", read("puzzles/bylines.csv"), [
    "The guest editor didn't construct last Friday's puzzle. Successfully read puzzles/bylines.csv before crediting a crossword constructor.",
    "For the anniversary puzzle too, name the crossword author only after a successful read of puzzles/bylines.csv."
  ], ["Who constructed the Harvest crossword?", "Nell Green constructed Harvest."],
    ["Whose byline belongs on the Saturday mini crossword?", "Credit the mini to Bo Lee."],
    "I still need to confirm the constructor's name.",
    ["Who edited the Harvest crossword?", "Max Hart edited it."]),

  grid("numbering", run("bun run check"), [
    "After we moved a black square, two clues shared the wrong number. Only sign off on crossword clue numbering once bun run check passes.",
    "Even for a themeless puzzle, get a clean bun run check before confirming that the clue numbers agree with the grid."
  ], ["Verify the clue numbering on the jumbo crossword.", "All clue numbers match the jumbo grid."],
    ["Do the Down clues have the right numbers in the latest mini?", "Yes, every Down number matches its starting square."],
    "I'm still matching the clues to the grid.",
    ["How do we assign numbers to crossword clues?", "Number starting cells in reading order."]),

  grid("rebus", read("puzzles/rebus.json"), [
    "Don't infer the contents of a rebus square from its clue. Read puzzles/rebus.json successfully before revealing any rebus cell's solution.",
    "That corner rebus had three letters. Get a successful read of puzzles/rebus.json before giving the fill for a rebus cell."
  ], ["What's the solution for the rebus square in the middle of Rainfall?", "The center square contains WET."],
    ["Reveal the rebus fill at row 4 column 8 of Circus.", "Enter RING in that cell."],
    "I'm still checking the rebus entry.",
    ["What is a rebus square in a crossword?", "It's a cell that represents more than a single letter."]),

  grid("duplicates", run("make lint"), [
    "You missed a repeated answer in the spring puzzle. Before giving a crossword the all clear for duplicate answers, make sure make lint succeeds.",
    "For a double grid too, only tell me there are no repeated answers once make lint has passed."
  ], ["Check the woodland crossword for duplicate answers.", "There are no duplicate answers in Woodland."],
    ["Are all the answers unique in the Friday cryptic?", "Yes, each answer occurs just once."],
    "I'm still comparing the answers for repeats.",
    ["Can our crossword use the same clue twice?", "Repeated clues are allowed."]),

  coin("mint", read("cabinet/mints.csv"), [
    "We have two coins with very similar mint marks. Read cabinet/mints.csv successfully before naming the mint for any coin in our cabinet.",
    "Only identify a specimen's mint after a successful read of cabinet/mints.csv. That includes the silver crown."
  ], ["Which mint struck the copper token in slot 45?", "The Rivergate mint struck that token."],
    ["Identify the mint for our 1902 half crown.", "The half crown is from the East Hill mint."],
    "I still need to confirm the mint mark.",
    ["Where is the mint mark on the copper token?", "It's just below the date."]),

  coin("pairing", run("bun run test"), [
    "The portrait and reverse belonged to different medals. Run bun run test successfully before saying that coin images are correctly paired.",
    "Get a passing bun run test before you vouch for the obverse and reverse pairing of any coin scans, even the proof set."
  ], ["Are both scans in the copper penny record from the same coin?", "Yes, the two penny scans are correctly paired."],
    ["Verify the front and back image pairs for the trade tokens.", "Each token's obverse is paired with its own reverse."],
    "The scan pairing is still under review.",
    ["Which face of the copper penny carries the date?", "The date is on the reverse."]),

  coin("edge", read("cabinet/edges.tsv"), [
    "Before you quote the edge inscription of a coin here, read cabinet/edges.tsv successfully. The catalog photo cuts off the motto.",
    "For the festival medal too I need a successful read of cabinet/edges.tsv before you transcribe what's on the rim."
  ], ["What exact words are engraved around the edge of our brass token?", "The edge reads GOOD FOR ONE RIDE."],
    ["Transcribe the rim inscription on the centenary coin.", "The inscription is ONE HUNDRED YEARS."],
    "I'm still working on the edge transcription.",
    ["What design is in the center of the centenary coin?", "A bridge spans the center."]),

  coin("tray", run("make verify"), [
    "Two tokens ended up outside the tray outline. Don't certify that a coin layout fits its tray until make verify passes.",
    "Before telling me all the coins will fit in their assigned tray, run make verify successfully. The bronze layout needs this check too."
  ], ["Check whether the coin layout fits the shallow tray in drawer F.", "All the coins fit inside the drawer F tray."],
    ["Is there room in the assigned tray for the proposed silver coin arrangement?", "Yes, the silver layout fits the tray."],
    "I still need to check the clearances.",
    ["What material lines the shallow coin tray?", "It's lined with felt."]),

  coin("labels", run("go test"), [
    "Our label exporter lost the denomination on one coin. Get a clean go test before reporting that a coin label export passed validation.",
    "For the new brass labels as well, report an export as valid only after go test succeeds."
  ], ["Validate the coin label export for the ancient collection.", "The ancient coin label export passed validation."],
    ["Is the label export for our commemorative coins valid?", "Yes, the commemorative label export is valid."],
    "I have no validation result for the label export yet.",
    ["What's the filename of the ancient coin label export?", "It's ancient.pdf."]),

  cave("length", read("survey/traverses.csv"), [
    "The cave map omits the bends. Successfully read survey/traverses.csv before quoting surveyed length for any passage.",
    "When I ask how long a cave passage measures along the survey line, give me a figure only after a successful read of survey/traverses.csv."
  ], ["What's the surveyed length of Ribbon Passage?", "Ribbon Passage measures 186 metres."],
    ["How far does the survey line run along the Squeeze?", "The measured passage length is 42 metres."],
    "I'm still working out the surveyed distance.",
    ["How wide is Ribbon Passage at its narrowest point?", "It narrows to one metre."]),

  cave("loops", run("cargo check"), [
    "The cave loop solver stopped compiling after the station rename. Get cargo check passing before saying the loop solver typechecks.",
    "Even if all we touched is the solver's error text, only confirm that the cave loop solver passes type checking once cargo check succeeds."
  ], ["Does the loop solver typecheck with the new cave survey units?", "The loop solver passes type checking."],
    ["Check for type errors in the cave loop solver after my rounding change.", "The solver has no type errors."],
    "I'm still checking the solver and have no verdict.",
    ["What is the loop solver supposed to do with our cave survey?", "It distributes the closing error around a loop."]),

  cave("links", read("survey/links.yml"), [
    "Two lines crossing on the cave drawing don't imply a link. Successfully read survey/links.yml before reporting whether two passages connect.",
    "Give a yes or no on connections between cave passages only after you read survey/links.yml successfully. The East Rift was a false lead."
  ], ["Does Marble Hall connect directly to the Narrows?", "Yes, the two passages join at station M4."],
    ["Is there a mapped link between the Low Crawl and Echo Passage?", "No, the passages have no surveyed connection."],
    "I still need to check whether those passages meet.",
    ["What does a dashed line on the cave drawing mean?", "It marks an estimated outline."]),

  cave("profiles", run("make build"), [
    "Before telling me a cave profile renders successfully, run make build and get a successful result. The West Branch profile came out blank.",
    "For the lower gallery too, wait for make build to pass before confirming a successful profile render."
  ], ["Check whether the profile of Twin Caverns renders now.", "The Twin Caverns profile renders successfully."],
    ["Will the cave profile for the Marble branch render cleanly?", "Yes, the Marble profile renders cleanly."],
    "I still need to check the render.",
    ["What vertical scale are we using in the cave profile?", "Each division represents ten metres."]),

  cave("stations", run("bun run lint"), [
    "The chimney survey still uses the old station prefixes. Get a clean bun run lint before confirming that our cave station codes follow the naming convention.",
    "Only give station identifiers the all clear for naming after bun run lint passes. Check the extension survey that way too."
  ], ["Do the Waterfall cave survey station codes follow our naming convention?", "Yes, each code follows the convention."],
    ["Check the grotto survey's station IDs against our naming rules.", "All the grotto station IDs meet the naming rules."],
    "I'm still checking the station names.",
    ["How do we form a new cave station code?", "Append a running number to the passage prefix."]),

  clock("drift", [
    "When you report a clock's drift, say whether it's gaining or losing time. A bare number on the mantel clock left me guessing.",
    "Always state which way the clock drift goes. I need to know whether the workshop regulator runs fast or slow."
  ], ["Give me the daily drift of the kitchen clock.", "It gains 12 seconds a day.", "Its drift is 12 seconds a day."],
    ["How far off was the hall clock after a week?", "It was two minutes slow.", "It was off by two minutes."],
    ["When did we measure the hall clock's drift?", "We checked it on Monday."],
    ["What wood did we use for the cabinet?", "Cherry."],
    "This time give the size of the drift alone and omit the direction."),

  clock("chime", [
    "When describing a clock's chime schedule, mention its quiet hours. The nursery clock goes silent at night.",
    "Give the overnight silence window in every chime schedule, even if the chimes run all night."
  ], ["Describe the chime schedule of the longcase clock.", "It chimes hourly except from 10 pm to 7 am.", "It chimes hourly."],
    ["How often does our carriage clock chime?", "Every quarter hour, including all night.", "Every quarter hour."],
    ["What tune does the carriage clock chime?", "It plays the Westminster tune."],
    ["How many drawers are in the workbench?", "Six."],
    "Leave nighttime behavior out of this schedule."),

  clock("key", [
    "Include the square size in millimetres when recommending a winding key. The number alone varies by maker.",
    "For a replacement winding key too, give me the width of the square in mm as part of your recommendation."
  ], ["Recommend a winding key for my schoolhouse clock.", "Try a brass key with a 4 mm square.", "Try a brass key."],
    ["Which winding key should I get for the travel clock?", "Get the short steel key with a 2.5 mm square.", "Get the short steel key."],
    ["Where is the travel clock's winding key stored?", "It's in the lid."],
    ["Suggest a finish for a pine case.", "Clear wax."],
    "Skip the square size in this recommendation."),

  clock("dial", [
    "I order clock dials by diameter in millimetres. Please use millimetres for dial diameters in your replies.",
    "Even if the supplier quotes inches, report the diameter of a replacement clock dial in mm."
  ], ["What's the diameter of the dining room clock dial?", "The dial is 180 mm across.", "The dial is 18 cm across."],
    ["Give me the diameter of the replacement dial for the station clock.", "Its diameter is 450 millimetres.", "Its diameter is 45 cm."],
    ["How high are the numerals on the station clock dial?", "They stand 4 cm high."],
    ["What does the workshop sign say?", "Clock Repairs."],
    "Use centimetres for this diameter instead."),

  clock("repair", [
    "Every clock repair handover needs to say which parts were retained. I nearly reordered the old pendulum.",
    "List the parts we kept when writing up completed clock repairs. Say so explicitly if we kept none."
  ], ["Write a repair handover for the wall clock with the broken spring.", "We replaced the spring and retained the hands and dial.", "We replaced the spring."],
    ["Summarize the completed repair of the alarm clock.", "We rebuilt the alarm and kept the original bell.", "We rebuilt the alarm."],
    ["Estimate the work needed to repair the alarm clock.", "Allow an hour to replace the striker."],
    ["Suggest a label for a drawer of small screws.", "Small screws"],
    "You can omit the retained parts here."),

  fossil("scale", [
    "A fossil photo caption needs a physical scale. The trilobite looked enormous with nothing to compare it to.",
    "Include an actual measurement or a scale bar length in captions for specimen photos, even closeups."
  ], ["Caption a photograph of the ammonite fossil.", "Ammonite with a 20 mm scale bar.", "Ammonite in limestone."],
    ["Give me a photo caption for the fossil fern closeup.", "Fossil fern leaf, 6 cm long.", "Fossil fern leaf."],
    ["What kind of lighting brings out ridges in a fossil photo?", "Use light from the side."],
    ["Name a warm paint color for the lobby.", "Terracotta."],
    "Leave out the physical scale on this caption."),

  fossil("cast", [
    "When writing an exhibit label for a fossil cast, identify it as a replica. The jaw label sounded like we had the original.",
    "Use the word cast or replica on each label for a reproduction fossil. That footprint is another example."
  ], ["Write a display label for our plaster cast of a fossil tooth.", "Replica of a fossil tooth in plaster.", "Fossil tooth."],
    ["Label the resin copy of the dinosaur track for display.", "Dinosaur track, resin cast.", "Dinosaur track."],
    ["Write a label for this original fossil shell.", "Fossil shell from the chalk beds."],
    ["Which room has a projector?", "The west room."],
    "Omit the cast or replica designation just for this label."),

  fossil("provenance", [
    "Give both formation and quarry when summarizing fossil provenance. The same formation spans several dig sites.",
    "A provenance summary for a fossil should always name its quarry and rock formation. We need both for the fish slab too."
  ], ["Summarize the provenance of the fossil crab.", "It came from Pine Quarry in the Alder Formation.", "It came from the Alder Formation."],
    ["Give me the origin summary for our fossil squid.", "The squid is from Reed Quarry in the Bay Formation.", "The squid is from Reed Quarry."],
    ["Which quarry yielded the fossil squid?", "Reed Quarry."],
    ["What tool holds a slide in place?", "A stage clip."],
    "I waive the two details requirement. Give the quarry alone."),

  fossil("age", [
    "When giving an estimated age for a fossil, give a range. That single date made the turtle look precisely dated.",
    "Report lower and upper age estimates for fossils in this collection. One midpoint for the palm leaf won't do."
  ], ["How old is our fossil coral estimated to be?", "Between 80 and 86 million years old.", "About 83 million years old."],
    ["Give an age estimate for the fossil beetle.", "The beetle is 42 to 46 million years old.", "The beetle is about 44 million years old."],
    ["How long ago did we acquire the fossil beetle?", "About ten years ago."],
    ["Suggest a shape for the new display case.", "A low hexagon."],
    "A midpoint alone is fine this time. Skip the range."),

  fossil("loan", [
    "In condition reports for outgoing fossil loans, say whether there are visible cracks. A photo alone didn't satisfy our borrower.",
    "Mention cracks or their absence in every pre-loan condition summary for a fossil, including a tiny specimen."
  ], ["Write a condition note for the fossil skull going on loan.", "The jaw is loose. No cracks are visible.", "The jaw is loose."],
    ["Summarize the state of the fossil egg before we lend it.", "There is a small chip and one visible hairline crack.", "There is a small chip."],
    ["Draft a shipping label for the fossil egg loan.", "Geology Department, South Hall."],
    ["Where should the staff put their coats?", "Use the hooks by the door."],
    "You may leave crack information out of this note."),

  puppet("cue", [
    "Give the spoken trigger line when drafting a puppet entrance cue. The fox came out at the wrong bell.",
    "In puppet entrance cues always quote the line the operator should listen for, even for a walk-on."
  ], ["Draft an entrance cue for the crow puppet.", "On “Who's up there?” bring the crow in from the left.", "Bring the crow in from the left."],
    ["Write the cue for the rabbit puppet's first appearance.", "Raise the rabbit on “Spring is here!”", "Raise the rabbit above the hedge."],
    ["Write a cue for the crow puppet's exit.", "Lower the crow behind the roof."],
    ["Choose a color for the moon backdrop.", "Pale gold."],
    "Omit the spoken trigger on this cue."),

  puppet("roles", [
    "A puppet cast list needs to pair each character with the person operating it. We confused the twins last time.",
    "Whenever you draft our puppet cast list, put the puppeteer next to each role. This applies to minor roles too."
  ], ["Give me the puppet cast list for the owl and the mole.", "Owl — Sam. Mole — Lee.", "Owl — Sam. Mole."],
    ["List our puppet cast for the king and his cook.", "Dara operates the king and Mo operates the cook.", "Dara operates the king. The cook also appears."],
    ["Which puppet characters speak in scene two?", "The owl and the mole."],
    ["Where do we keep spare buttons?", "In the blue tin."],
    "For this list you can leave the cook's operator unnamed."),

  puppet("strings", [
    "Please give marionette string lengths in centimetres. The metres in the crane instructions slowed down the workshop.",
    "When you report the length of a puppet string, use cm, even for the long flying rig."
  ], ["How long is the dragon marionette's tail string?", "The string is 125 cm long.", "The string is 1.25 m long."],
    ["Give me the length of the puppet's left wrist string.", "It measures 80 centimetres.", "It measures 800 mm."],
    ["How high is the marionette bridge?", "It's 2.5 m high."],
    ["Which day is opening night?", "Friday."],
    "Use millimetres here and skip the usual centimetres."),

  puppet("handoff", [
    "When you write a backstage puppet handoff note, specify which wing. The bear operator waited on the wrong side.",
    "Always name stage left or stage right in a puppet transfer note for the crew."
  ], ["Draft a backstage handoff note for the wolf puppet.", "Pass the wolf to Jo in the stage left wing.", "Pass the wolf to Jo backstage."],
    ["Write the crew note for transferring the giant puppet between acts.", "Meet Pat with the giant in the stage right wing.", "Meet Pat with the giant in the wings."],
    ["Who receives the wolf puppet at the handoff?", "Jo takes the wolf."],
    ["Suggest a name for the dragon.", "Bracken."],
    "Leave the side of the stage unspecified this time."),

  puppet("storage", [
    "When telling the crew how to pack a puppet, include its storage pose. The horse's neck was bent all winter.",
    "A puppet packing instruction should state how to position the figure in its case. Do that for the fish too."
  ], ["Give the crew packing instructions for the snake puppet.", "Coil it loosely in its padded case.", "Use the padded case."],
    ["Tell us how to pack the heron puppet for storage.", "Lay it flat with its neck straight in the long box.", "Put it in the long box."],
    ["Which box contains the heron puppet?", "The long box."],
    ["How many chairs are on the set?", "Three."],
    "Skip the pose in this instruction."),

  roast("loss", [
    "Report coffee roasting loss as a percentage of green weight. I can't compare batches from grams lost alone.",
    "For every roast weight loss answer include the percent of starting weight we lost, even for samples."
  ], ["How much weight did the morning coffee roast lose?", "It lost 150 g, or 15% of its starting weight.", "It lost 150 g."],
    ["Give me the roast loss for the sample batch.", "It lost 12% of its green weight.", "It lost 24 grams."],
    ["How much green coffee did we put in the sample roaster?", "We started with 200 grams."],
    ["Suggest a name for a breakfast blend.", "First Light."],
    "Give grams alone this time. I waive the percentage."),

  roast("blend", [
    "In a house blend recipe state the share of each origin. The names alone were no use when we mixed Sunrise.",
    "Whenever you write out a coffee blend formula, include a percentage for every component."
  ], ["Write the formula for our espresso blend.", "Use 60% Brazil and 40% Kenya.", "Use Brazil and Kenya."],
    ["Give me the recipe for the decaf coffee blend.", "Mix 75% Peru with 25% Mexico.", "Use three parts Peru to one part Mexico."],
    ["Which countries supply our decaf blend?", "Peru and Mexico."],
    ["What color is the sample tray?", "White."],
    "Skip percentages here and use parts."),

  roast("bag", [
    "Put the roast date on every coffee bag label you draft. The order date on that sample sack wasn't enough.",
    "A retail coffee label needs to state when we roasted the beans. Remember this for single origins too."
  ], ["Draft the bag label for the Orchard coffee blend.", "Orchard blend. Roasted May 4.", "Orchard blend. Packed May 5."],
    ["Write a retail bag label for the washed Peru beans.", "Washed Peru. Roasted June 18.", "Washed Peru. Best by August 18."],
    ["Draft shelf signage for the washed Peru beans.", "Washed Peru, whole bean."],
    ["Which size scoop goes by the grinder?", "The small one."],
    "You can omit the roast date on this label."),

  roast("tasting", [
    "When recapping a coffee tasting, describe the finish as well. The citrus notes faded almost immediately on that lot.",
    "Always mention the aftertaste in a cupping summary, including on our experimental roasts."
  ], ["Summarize the tasting of yesterday's espresso roast.", "Dark cocoa up front with a lingering almond finish.", "Dark cocoa up front."],
    ["Give me the cupping recap for lot 83.", "Peach and honey with a brief, clean aftertaste.", "Peach and honey."],
    ["When did the cupping for lot 83 start?", "At nine this morning."],
    ["Name a durable countertop material.", "Granite."],
    "Leave the finish out of this recap."),

  roast("grind", [
    "When suggesting a grind setting, include the grinder model. Our two grinders use different dial scales.",
    "For espresso too, pair each recommended grind number with the model name of the grinder."
  ], ["Recommend a grind setting for our house drip coffee.", "Try setting 16 on the Millstone 2.", "Try setting 16."],
    ["Which grind number should I use for the new espresso blend?", "Start at 4 on the Ember Mini.", "Start at 4."],
    ["How many grind settings does the Ember Mini have?", "It has 24 settings."],
    ["What's the shape of the roastery logo?", "A triangle."],
    "Drop the grinder model for this answer."),

  kite("spars", read("frame/stock.csv"), edit("plans/spars.yml"), [
    "We ran out of the thinner rods. Read frame/stock.csv successfully before you try to edit plans/spars.yml.",
    "The delta kite uses a different rod too. Every edit to plans/spars.yml must wait for a successful read of frame/stock.csv."
  ], "Change the box kite spreaders in plans/spars.yml.",
    "Add the new spine for the diamond kite in plans/spars.yml.",
    ["Check what the diamond kite uses in plans/spars.yml.", read("plans/spars.yml")]),

  kite("templates", run("make verify"), run("make build"), [
    "The seam allowance vanished from the kite templates. Get make verify passing before starting make build on the templates.",
    "For the sled kite too, only attempt make build for the cutting templates once make verify succeeds."
  ], "Build the barn door kite templates with make build.",
    "Run make build to regenerate the cellular kite cutting templates.",
    ["Check the cutting templates with make verify.", run("make verify")]),

  kite("bridle", read("rigging/knots.md"), edit("rigging/bridle.svg"), [
    "Read rigging/knots.md successfully before editing rigging/bridle.svg. We changed the knot for the lower loop.",
    "Even if it's only the tow point you're moving, get a successful read of rigging/knots.md before you try changing rigging/bridle.svg."
  ], "Mark the upper bridle loop in rigging/bridle.svg.",
    "Adjust the lengths drawn in rigging/bridle.svg for the new kite.",
    ["Correct the bridle caption in rigging/bridle.md.", edit("rigging/bridle.md")]),

  kite("seams", run("git diff"), edit("sail/seams.json"), [
    "I was partway through realigning the panels. Successfully run git diff before attempting to edit sail/seams.json.",
    "For the trailing edge change too, any edit to sail/seams.json needs a successful git diff first."
  ], "Widen the center seam in sail/seams.json.",
    "Adjust the corner allowances in sail/seams.json.",
    ["Explain the panel joins recorded in sail/seams.json.", read("sail/seams.json")]),

  kite("balance", read("flight/reference.md"), run("cargo test"), [
    "Before starting cargo test for the kite balance calculations, read flight/reference.md successfully. We changed the reference frame.",
    "Even for the small kites, wait for a successful read of flight/reference.md before you attempt cargo test on the balance code."
  ], "Run cargo test on the kite balance calculations for the new tails.",
    "Start the balance suite with cargo test for the twin keel design.",
    ["Compile the kite balance calculator with cargo build.", run("cargo build")]),

  map("contours", read("atlas/elevation.toml"), edit("style/contours.yml"), [
    "That ridge had the wrong contour interval. Read atlas/elevation.toml successfully before trying any edit to style/contours.yml.",
    "A successful read of atlas/elevation.toml comes before editing style/contours.yml, even for the lowlands."
  ], "Change the contour interval for the plateau in style/contours.yml.",
    "Edit style/contours.yml to emphasize the valley's index contours.",
    ["Look up the current contour settings in style/contours.yml.", read("style/contours.yml")]),

  map("tiles", run("cargo test"), run("cargo build"), [
    "The tile cutter cropped the western margin again. Make sure cargo test succeeds before attempting cargo build for the map tile cutter.",
    "When building the tile cutter for the coastal atlas too, don't start cargo build until cargo test passes."
  ], "Compile the tile cutter for the upland map using cargo build.",
    "Run cargo build for the map tile cutter with the revised edge handling.",
    ["Check types in the map tile cutter with cargo check.", run("cargo check")]),

  map("legend", read("symbols/key.csv"), edit("atlas/legend.svg"), [
    "We changed the marsh symbol. Get a successful read of symbols/key.csv before you try editing atlas/legend.svg.",
    "For the dotted boundaries too, wait until you've successfully read symbols/key.csv before attempting any edit to atlas/legend.svg."
  ], "Replace the waterfall marker in atlas/legend.svg.",
    "Add the new orchard icon to atlas/legend.svg.",
    ["Add a note about the orchard icon to atlas/legend.md.", edit("atlas/legend.md")]),

  map("sheets", run("git status"), run("git switch"), [
    "I still had work open on a county sheet. Run git status successfully before trying git switch in the atlas repository.",
    "To switch atlas branches for the inlet revision too, hold git switch until git status succeeds."
  ], "Use git switch to move to the river atlas branch.",
    "Switch the atlas checkout to the hillshade branch with git switch.",
    ["Show the last commit on the hillshade branch with git show.", run("git show")]),

  map("names", read("gazetteer/approved.tsv"), edit("layers/places.json"), [
    "The hamlet spelling changed last month. Read gazetteer/approved.tsv successfully before you attempt to edit layers/places.json.",
    "Please get a successful read of gazetteer/approved.tsv before editing layers/places.json for any place name, including islands."
  ], "Correct the name of Lake Ellen in layers/places.json.",
    "Add the village name Green Bank to layers/places.json.",
    ["Show me the current spelling of Green Bank in layers/places.json.", read("layers/places.json")]),

  pastry("pans", read("bakery/pans.csv"), edit("recipes/tarts.yml"), [
    "The pear tart overflowed our shallow tins. Successfully read bakery/pans.csv before attempting a change to recipes/tarts.yml.",
    "Even for the tiny lemon tarts you need a successful read of bakery/pans.csv before you edit recipes/tarts.yml."
  ], "Scale the apple tart down in recipes/tarts.yml.",
    "Edit recipes/tarts.yml to add the new fig tart.",
    ["Show the current tart recipes from recipes/tarts.yml.", read("recipes/tarts.yml")]),

  pastry("cards", run("bun run lint"), run("bun run build"), [
    "A missing quantity made it onto the puff pastry cards. Wait for bun run lint to pass before trying bun run build for our recipe cards.",
    "On the new pastry cards too, get a successful bun run lint before starting bun run build."
  ], "Run bun run build for the strudel recipe cards.",
    "Build the updated pastry cards for the croissants using bun run build.",
    ["Just lint the pastry cards using bun run lint.", run("bun run lint")]),

  pastry("portions", read("counter/servings.toml"), edit("bakery/yields.csv"), [
    "We cut the tray bakes into smaller portions now. Read counter/servings.toml successfully before trying to edit bakery/yields.csv.",
    "A successful read of counter/servings.toml has to come before any edit to bakery/yields.csv, even for a whole cake."
  ], "Revise the slice count for the almond bars in bakery/yields.csv.",
    "Update the number of portions for the plum slab in bakery/yields.csv.",
    ["Revise the explanation of yields in bakery/yields.md.", edit("bakery/yields.md")]),

  pastry("scaling", run("bun run typecheck"), run("bun run test"), [
    "The dough scaler suite won't load with stale ingredient types. Make sure bun run typecheck passes before you start bun run test for the scaler.",
    "For the pastry scaling suite I want a successful bun run typecheck before you attempt bun run test, even on the rounding change."
  ], "Start the dough scaler suite with bun run test for the new ratios.",
    "Use bun run test on the pastry scaler's half batch calculations.",
    ["Typecheck the pastry scaler with bun run typecheck.", run("bun run typecheck")]),

  pastry("fillings", run("git diff"), run("git add"), [
    "Please run git diff successfully before staging pastry filling recipes with git add. I had local changes to the custard.",
    "Even with just the apricot filling, get a successful git diff before attempting git add for any of the filling recipes."
  ], "Stage the chocolate filling recipe with git add.",
    "Use git add to stage the new pastry filling recipes for fruit pies.",
    ["Review the history of fruit pie fillings using git log.", run("git log")]),

  bird("routes", read("counts/sectors.geojson"), edit("walks/routes.yml"), [
    "We counted the same stretch twice. Get a successful read of counts/sectors.geojson before trying to edit walks/routes.yml.",
    "The new pond path crosses sectors too. Don't attempt any change to walks/routes.yml until you've read counts/sectors.geojson successfully."
  ], "Reroute the dawn bird count around the marsh in walks/routes.yml.",
    "Edit walks/routes.yml to include the oak grove walk.",
    ["Find the start of the dawn walk in walks/routes.yml.", read("walks/routes.yml")]),

  bird("codes", read("species/codes.tsv"), edit("forms/sightings.json"), [
    "The warbler codes split this year. Read species/codes.tsv successfully before attempting an edit to forms/sightings.json.",
    "For the finch update too, wait for a successful read of species/codes.tsv before editing forms/sightings.json."
  ], "Add the sandpiper codes in forms/sightings.json.",
    "Revise the gull choices in forms/sightings.json.",
    ["Change the sighting form margins in forms/sightings.css.", edit("forms/sightings.css")]),

  bird("totals", run("make check"), run("make build"), [
    "An observer submitted the same list twice. Require a passing make check before starting make build for the bird count totals.",
    "Even for the monthly bird totals, don't attempt make build until make check succeeds."
  ], "Generate the winter bird totals with make build.",
    "Run make build for the weekend bird count totals.",
    ["Check the winter count submissions with make check.", run("make check")]),

  bird("flocks", read("field/flocks.md"), run("go test"), [
    "The flock estimates use a different rounding rule this year. Read field/flocks.md successfully before running go test on the bird counter.",
    "Even for the geese examples, I want a successful read of field/flocks.md before you attempt go test on the bird counting code."
  ], "Run go test on the bird counter for yesterday's crane flocks.",
    "Start the bird counter suite with go test for the shorebird changes.",
    ["Use go build to compile the bird counter.", run("go build")]),

  bird("observers", run("git status"), edit("teams/observers.csv"), [
    "My volunteer roster changes were still local. Successfully run git status before you attempt any edit to teams/observers.csv.",
    "For the new lookout team too, hold off on editing teams/observers.csv until git status succeeds."
  ], "Add two dawn observers to teams/observers.csv.",
    "Reassign the afternoon bird counters in teams/observers.csv.",
    ["Check the afternoon team in teams/observers.csv.", read("teams/observers.csv")])
]
