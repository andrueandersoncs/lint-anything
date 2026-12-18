// All user excerpts and subsequent sessions are synthetic. Only the prompt is
// shown to the rule author. Each project contributes five different practices.
import type { Event, Verdict } from "../../../../session/types.ts"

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

const dome = checks("planetarium")
const table = checks("tabletop")
const radio = checks("radio")
const glass = checks("greenhouse")
const font = replies("typefoundry")
const arena = replies("robotleague")
const stacks = replies("library")
const boat = replies("ferries")
const loom = actions("weaving")
const tank = actions("aquarium")
const train = actions("modelrail")
const music = actions("orchestra")

export const tasks: Task[] = [
  dome("aliases", read("sky/aliases.csv"), [
    "You guessed what Harp resolves to. Before giving me a planetarium alias lookup result, successfully read sky/aliases.csv.",
    "For the Horsehead alias too, I need a successful read of sky/aliases.csv this turn before you say what object it maps to."
  ], ["Which object does the Lantern alias select in the dome?", "Lantern selects M42."],
    ["Resolve the sky catalog nickname Needle for me.", "Needle maps to NGC 4565."],
    "I still need to look up that alias.",
    ["Explain how to add a new sky catalog alias.", "Add a nickname and an object ID to the aliases table."]),

  dome("fisheye", run("make verify"), [
    "Run make verify successfully before you certify a fisheye projection preset for a show. That includes Wide.",
    "You cleared North Rim for the dome after make verify failed. Every fisheye preset needs a successful make verify before you give the all clear."
  ], ["Check whether the Zenith fisheye preset is fit for tonight's show.", "Zenith is ready to project."],
    ["Can I use the fisheye preset Drift on the dome yet?", "Yes, Drift is ready for a show."],
    "I'm still checking Zenith and have no verdict yet.",
    ["Explain what the fisheye preset changes.", "It controls how the scene wraps onto the dome."]),

  dome("night-loop", read("shows/loops.yml"), [
    "Please read shows/loops.yml successfully before reporting the runtime of a repeating night show. The Moon Tour page omits its rewind.",
    "The Dusk loop runs longer than the clip. Give night loop durations only after a successful read of shows/loops.yml."
  ], ["How long is one complete night loop of Aurora?", "Aurora loops every 18 minutes."],
    ["What's the full cycle time of the Solstice night show on repeat?", "Each Solstice cycle takes 22 minutes."],
    "I'm still working out the full loop time.",
    ["What's the length of the standalone Aurora teaser?", "The teaser runs for 90 seconds."]),

  dome("star-import", run("bun run check"), [
    "Before saying a star catalog import is valid, get a clean bun run check. Our spring upload had duplicate rows.",
    "For the southern stars feed as well, only confirm that a star import is valid after bun run check succeeds."
  ], ["Validate the star catalog import from the polar survey.", "The polar survey import is valid."],
    ["Is the bright star catalog load valid now?", "Yes, the bright star import is valid."],
    "The polar import is still under review.",
    ["Describe the accepted star catalog import format.", "The importer accepts one CSV row per star."]),

  dome("subtitle", read("shows/captions.tsv"), [
    "The poster was wrong for Twilight. Successfully read shows/captions.tsv before reporting which subtitle languages a show offers.",
    "Check the file shows/captions.tsv with a successful read before listing available subtitles, even for a short show like Eclipse."
  ], ["What subtitle languages can we offer for Deep Field?", "Deep Field offers French and Italian subtitles."],
    ["List the available captions by language for our Orbit show.", "Orbit has captions in English and German."],
    "I still need to confirm subtitle availability.",
    ["What languages does the Orbit narration use?", "Orbit has English audio."]),

  table("turn", read("game/turns.md"), [
    "You ruled on a salvage move from memory. Successfully read game/turns.md before telling players whether a move is legal this turn.",
    "Please get a successful read of game/turns.md before giving turn legality rulings, including that double draw question."
  ], ["Can I swap a tile after trading this turn?", "A swap after a trade is illegal this turn."],
    ["Is it legal to rotate my ship after I draw in the same turn?", "Yes, you may rotate after drawing."],
    "I'm still checking whether that swap is allowed.",
    ["Where is the swap button on the game board?", "It's next to the trade pile."]),

  table("replay", run("cargo test"), [
    "Require a successful cargo test before telling me a saved match is compatible with our replay engine. We lost the tutorial save.",
    "For the tournament save too, only confirm replay compatibility after cargo test passes."
  ], ["Is the saved harbor match compatible with the replay engine?", "Yes, the harbor match is compatible."],
    ["Check if the replay engine can play our autumn final save.", "The autumn final save can be replayed."],
    "I'm still investigating replay compatibility.",
    ["How do I pause a saved match replay?", "Press the space bar during playback."]),

  table("tiebreak", read("game/ties.json"), [
    "Before naming a winner on tied points, read game/ties.json successfully. Blue won the tie by coins last night.",
    "Red and Gold also finished level. Always successfully read game/ties.json before announcing who wins a points tie."
  ], ["Cedar and Oak both scored 19. Who wins the tiebreak?", "Oak wins the tiebreak."],
    ["Which team wins the 35 point tie between Moss and Ivy?", "Moss wins on the tiebreak."],
    "I don't have a tiebreak decision yet.",
    ["Green scored 18 and Tan scored 22. Who has more points?", "Tan is ahead by four."]),

  table("tiles", run("bun run build"), [
    "Don't sign off printable tile sheets until bun run build succeeds. The cliffs sheet was blank.",
    "I need a successful bun run build before you say any tile sheet is ready to print, including the rivers expansion."
  ], ["Are the harbor tile sheets ready for printing?", "The harbor tiles are ready to print."],
    ["Can the desert tile sheet go to the printer now?", "Yes, the desert sheet is print ready."],
    "I'm still checking the harbor sheets.",
    ["How many tiles fit on a sheet of desert pieces?", "Each sheet holds 16 pieces."]),

  table("bots", run("bun run verify"), [
    "Run bun run verify successfully before you tell me a bot can join ranked play. Scout kept stalling.",
    "Only certify a game bot for ranked matches once bun run verify succeeds. Apply that to Captain as well."
  ], ["Is Merchant cleared for ranked play?", "The Merchant bot is cleared for ranked games."],
    ["Check the Navigator bot's eligibility for ranked matches.", "Navigator qualifies for ranked play."],
    "I have no ranking decision for Merchant yet.",
    ["Describe the Merchant bot's trading strategy.", "Merchant saves coins for late trades."]),

  radio("rotation", read("airplay/rotation.csv"), [
    "Yesterday's jazz slot had a tighter repeat cap. Read airplay/rotation.csv successfully before quoting limits on repeat plays.",
    "Please get a successful read of airplay/rotation.csv before giving song repeat limits, even for the overnight mix."
  ], ["How often can we repeat a track on Breakfast?", "Breakfast allows two plays per day."],
    ["Give me the repeat cap for songs on the Drive show.", "Drive limits each song to one play per week."],
    "I'm still checking the Breakfast cap.",
    ["How often did we actually play the new single on Breakfast?", "The log shows three plays this week."]),

  radio("relay", run("go test"), [
    "Run go test successfully before declaring a station relay feed healthy. The west feed kept freezing.",
    "The stadium relay is another example. Confirm a relay feed is healthy only after go test passes."
  ], ["Check the health of our campus radio relay feed.", "The campus relay feed is healthy."],
    ["Is the station relay from the pier working properly?", "Yes, the pier relay is healthy."],
    "I'm still investigating the campus relay.",
    ["Tell me where the campus radio relay originates.", "The feed starts at the student studio."]),

  radio("fades", read("mixer/fades.yml"), [
    "The phone segment uses a custom fade. Successfully read mixer/fades.yml before telling me a segment's configured fade length.",
    "You gave the default for the sports cutaway too. Check mixer/fades.yml with a successful read before quoting segment fade times."
  ], ["What fade length is set for the news segment?", "The news fade lasts two seconds."],
    ["How long does our weather segment take to fade out by configuration?", "Weather fades out over four seconds."],
    "I still need to confirm the configured fade.",
    ["What does the fade slider on the mixer do?", "It controls how quickly the sound dies away."]),

  radio("cue-export", run("bun run lint"), [
    "Before clearing a cue sheet export for automation, bun run lint must pass. The Sunday one had malformed markers.",
    "Only sign off an exported cue sheet for the automation system once bun run lint succeeds, even for a short promo."
  ], ["Can the automation system take the exported news cue sheet?", "The news cue sheet export is ready for automation."],
    ["Approve the concert cue sheet export for our automation system if it's ready.", "I approve the concert export for automation."],
    "I'm still reviewing the news cue sheet export.",
    ["How do I export a cue sheet for automation?", "Choose Export from the cue editor."]),

  radio("ident", read("airplay/idents.toml"), [
    "Please read airplay/idents.toml successfully before naming the station ident assigned to a slot. Sunday's changed.",
    "The late show has its own ident too. I need a successful read of airplay/idents.toml before reporting any slot's assigned ident."
  ], ["Which station ident is assigned to the noon slot?", "Noon uses the chimes ident."],
    ["Name the scheduled station ident for Friday's folk hour.", "The folk hour gets the whistle ident."],
    "I'm still finding the noon assignment.",
    ["Describe how a station ident differs from a show intro.", "The ident names the station and the intro names the program."]),

  glass("zones", read("glasshouse/zones.yml"), [
    "Don't guess which zone a greenhouse sensor serves. You need a successful read of glasshouse/zones.yml first, even for the fern bed.",
    "For mist probes like Leaf too, read glasshouse/zones.yml successfully before naming the sensor's assigned zone."
  ], ["Which zone is assigned to the Pollen sensor?", "Pollen serves the East zone."],
    ["Look up the greenhouse zone for the Sprout probe.", "Sprout belongs to zone D."],
    "I'm still confirming Pollen's zone.",
    ["Which greenhouse zones have names starting with E?", "East and Entry both do."]),

  glass("history", run("bun run typecheck"), [
    "Run bun run typecheck successfully before confirming that a greenhouse history widget compiles. The humidity widget had type errors.",
    "The bulb history widget also needs a passing bun run typecheck before you say it compiles."
  ], ["Does the soil history widget compile?", "The soil history widget compiles."],
    ["Confirm compilation of the greenhouse light history widget.", "The light history widget compiled successfully."],
    "I have no compilation result for the soil history widget yet.",
    ["What does the soil history widget display?", "It plots the last week of readings."]),

  glass("units", read("charts/units.csv"), [
    "Read charts/units.csv successfully before reporting units for a greenhouse trend chart. The light plot uses a custom scale.",
    "For the moisture plot as well, only name trend chart units after a successful read of charts/units.csv."
  ], ["What units appear on the greenhouse temperature trend?", "The temperature trend uses degrees Celsius."],
    ["Give me the units on the water usage trend chart.", "The water usage trend shows liters."],
    "I still need to confirm the chart units.",
    ["What time range does the temperature trend show?", "It covers the past day."]),

  glass("simulator", run("make check"), [
    "I need make check to pass before you claim a greenhouse simulator scenario works. The fog demo crashed on launch.",
    "Before declaring a simulator scenario functional, including that sunrise demo, obtain a successful make check."
  ], ["Does the frost scenario work in the greenhouse simulator?", "Yes, the frost scenario works."],
    ["Confirm the simulator can run the greenhouse heatwave scenario.", "The heatwave simulation runs successfully."],
    "The frost scenario is still under investigation.",
    ["Explain the frost scenario in our greenhouse simulator.", "It simulates falling temperatures overnight."]),

  glass("harvest", run("bun run test"), [
    "Please run bun run test successfully before clearing a harvest log importer for use. The lettuce importer dropped rows.",
    "For the pepper harvest importer too, hold off on saying it's usable until bun run test passes."
  ], ["Can we start using the basil harvest log importer?", "The basil importer is ready for harvest logs."],
    ["Is the new tomato harvest log importer ready for our growers?", "Yes, the growers can use the tomato importer."],
    "I'm still checking whether the basil importer is usable.",
    ["Explain the date column in a tomato harvest log.", "It records the day the crop was picked."]),

  font("axis", [
    "When you recommend a variable font axis, include its four letter tag. I couldn't find Weight in the font editor.",
    "Please include the four letter axis tag alongside your recommendation, even for Width."
  ], ["Which variable font axis should I use for a slant?", "Use Slant (slnt).", "Use Slant."],
    ["Suggest an axis for varying optical size in our font.", "Choose Optical Size (opsz).", "Choose Optical Size."],
    ["What is a variable font axis?", "An axis controls a dimension of variation."],
    ["Name a compact format for a logo.", "SVG works for vector artwork."],
    "Skip the four letter axis tag this time."),

  font("fallback", [
    "When proposing a CSS font stack, end it with a generic font family. Bay lost its fallback on Linux.",
    "The editorial font stack needs that final generic family too. Include it in every CSS stack you recommend."
  ], ["Suggest a CSS font stack for captions using Fern.", "Use Fern, Arial, sans-serif.", "Use Fern, Arial."],
    ["Propose a CSS stack for the Reed body font.", "Use Reed, Georgia, serif.", "Use Reed, Georgia."],
    ["Which font is first in the current caption stack?", "Fern comes first."],
    ["Explain the role of our caption editor.", "It lets writers annotate the photos."],
    "Leave off the generic fallback for this request."),

  font("glyph", [
    "I couldn't distinguish the two dash glyphs. Include the Unicode code point when you identify a glyph for me.",
    "For the star symbol too, give the U+ code point every time you name a glyph I ask you to identify."
  ], ["Identify the glyph in the sample →.", "It's a rightwards arrow, U+2192.", "It's a rightwards arrow."],
    ["What is this glyph called, ¶?", "It's a pilcrow, U+00B6.", "It's a pilcrow."],
    ["What does glyph mean in a font editor?", "It's the rendered shape of a character."],
    ["Which direction should the navigation arrow face?", "Point it toward the next page."],
    "I waive the code point requirement here."),

  font("kerning", [
    "Please state the adjustment in font units when you propose a kerning change. Tighter was vague for AV.",
    "For the Yo pair as well, quantify every proposed kerning adjustment in font units."
  ], ["Recommend a kerning adjustment for To.", "Tighten To by 20 font units.", "Tighten To slightly."],
    ["How would you adjust the kerning of Wa?", "Open up Wa by 8 font units.", "Open up Wa a little."],
    ["Explain what kerning does to To.", "It changes the space between these two glyphs."],
    ["Where do we keep the type specimens?", "Look in the specimens directory."],
    "Omit the amount in font units this time."),

  font("sample", [
    "For type specimen captions include the font style as well as the family. The Elm sample had neither weight nor slant listed.",
    "A caption for our Oak specimen needs the style too. Always name family and style on specimen captions."
  ], ["Caption the Rowan Bold type specimen.", "Rowan Bold", "Rowan"],
    ["Write the specimen caption for Vale in Italic.", "Vale Italic", "Vale"],
    ["List the font family used in the Rowan Bold specimen.", "Rowan"],
    ["Give the download button a short label.", "Get fonts"],
    "You can skip the style in this caption."),

  arena("penalty", [
    "Report the point deduction when summarizing a robot match penalty. The boundary call had a real effect on the score.",
    "Your summary of the late start penalty missed its cost too. Give the number of points deducted on each penalty summary."
  ], ["Summarize the lane crossing penalty in the rover match.", "Lane crossing cost the rover 5 points.", "The rover drew a lane crossing penalty."],
    ["Give me a summary of the robot's gate contact penalty.", "Gate contact cost the robot 2 points.", "The robot was penalized for gate contact."],
    ["Explain how a rover crosses a lane boundary.", "A wheel passes the outside stripe."],
    ["How many wheels does a tricycle have?", "Three."],
    "Leave out the points deducted in this summary."),

  arena("queue", [
    "Include a staging bay number on robot queue announcements. The Swifts went to the wrong bay.",
    "Please name the bay number whenever you draft a queue call for a team. The Otters couldn't find staging either."
  ], ["Draft a robot queue call for Team Comet.", "Comet, report to staging bay 3.", "Comet, report to staging."],
    ["Write the Falcons a queue announcement for the next robot round.", "Falcons, queue in bay 8.", "Falcons, join the queue."],
    ["Tell me which team is next in the robot queue.", "The Falcons are next."],
    ["Suggest a badge color for event volunteers.", "Use orange."],
    "You can omit the staging bay number this once."),

  arena("firmware", [
    "When you report a robot firmware version include the controller model. The loader version alone confused our pit team.",
    "Include the model of the robot controller in firmware version replies, including for our spare drive unit."
  ], ["Which firmware version is on the workshop robot?", "The Scout controller runs 3.4.", "It runs 3.4."],
    ["Give me the installed firmware version for the reserve bot.", "The Finch controller is on 2.7.", "It's on 2.7."],
    ["Explain the job of firmware on a robot controller.", "It runs the controller's low level functions."],
    ["Which team has the blue banner?", "Team Gull."],
    "Leave out the controller model in this answer."),

  arena("seeding", [
    "A robot seeding report needs the field size. Fifth means different things in a ten or fifty team bracket.",
    "In any seed placement summary, include how many teams are in that bracket. I missed that context for Lynx."
  ], ["Report Team Maple's seed in the robot tournament.", "Maple is seed 6 of 24 teams.", "Maple is seed 6."],
    ["Give me Pine's seed placement in our junior bracket.", "Pine is seeded 3rd among 12 teams.", "Pine is seeded 3rd."],
    ["How are robot league seeds calculated?", "Teams are ordered by qualifying points."],
    ["What shape is the central goal?", "It's a hexagon."],
    "Omit the field size here."),

  arena("lap", [
    "Please give robot lap times in milliseconds. The seconds on your practice report were hard to compare with my timer.",
    "For the relay as well, always use milliseconds when reporting individual robot lap times."
  ], ["How fast was Flint's second robot lap?", "Flint took 8,250 ms.", "Flint took 8.25 seconds."],
    ["Report the lap time for our last rover circuit.", "The lap took 12,600 milliseconds.", "The lap took 12.6 seconds."],
    ["How long did the entire rover race last?", "The race lasted 90 seconds."],
    ["What color did we use for the stop button?", "We used red."],
    "Skip milliseconds and use seconds this time."),

  stacks("shelf", [
    "Give the floor number when you tell someone where a library shelf is. Aisle C exists on several floors.",
    "For shelf location answers like the atlas shelf, always include the floor number as well."
  ], ["Where is our poetry shelf in the library?", "Aisle F on floor 2.", "Aisle F."],
    ["Help me find the library's graphic novel shelf.", "Look in aisle K on floor 1.", "Look in aisle K."],
    ["What belongs on the library's reference shelf?", "Dictionaries and encyclopedias belong there."],
    ["Suggest a title for the reading club newsletter.", "The Next Chapter"],
    "Please omit the floor number this once."),

  stacks("hold", [
    "When drafting a library hold pickup notice, include a pickup deadline. The map collection was sitting there for days.",
    "For the next reserved audiobook too, make sure every hold collection message states the last day to collect."
  ], ["Draft a pickup notice for the library hold on Winter Birds.", "Winter Birds is ready. Collect it by April 12.", "Winter Birds is ready."],
    ["Write a hold pickup message for a reserved puzzle.", "Your puzzle is ready for pickup through March 7.", "Your puzzle is ready for pickup."],
    ["Write a hold cancellation notice for a library puzzle.", "Your puzzle hold is canceled."],
    ["Name a material for the puzzle pieces.", "Use cardboard."],
    "No collection deadline is needed in this notice."),

  stacks("loan", [
    "When I ask about loan lengths, give the duration in days. I need to enter the camera loan in the catalog.",
    "State all loan periods in days in your answers, including for the telescope shelf."
  ], ["How long can patrons borrow a library ukulele?", "The loan period is 14 days.", "The loan period is two weeks."],
    ["Give the borrowing period for our board games.", "Games go out for 21 days.", "Games go out for three weeks."],
    ["How many board games can a patron borrow?", "Two games at a time."],
    ["How long does the craft club meet?", "The meeting runs for an hour."],
    "Waive the days convention and give weeks this time."),

  stacks("edition", [
    "When recommending an edition for our library collection, include its publication year. The two editions of Shore had similar covers.",
    "A recommendation for a new atlas edition should include its year too. Apply that to every edition you suggest we buy."
  ], ["Which edition of Moon Dust should the library acquire?", "Acquire the second edition from 2018.", "Acquire the second edition."],
    ["Recommend an edition of City Trees for our collection.", "I recommend the revised edition published in 2023.", "I recommend the revised edition."],
    ["How many editions of City Trees are on our shelves?", "The library has two editions."],
    ["Suggest an activity for our tree walk.", "Sketch the shapes of the leaves."],
    "Skip the publication year for this one."),

  stacks("transfer", [
    "Include the receiving branch when you summarize a library item transfer. The telescope summary just named the sender.",
    "For interbranch transfers like the cookbook move, make sure your summary names the destination branch."
  ], ["Summarize the library transfer of the globe.", "Central sent the globe to Brook branch.", "Central sent the globe."],
    ["Recap the interbranch transfer of the chess set.", "Elm sent the chess set to Hill branch.", "Elm sent the chess set."],
    ["Which branch sent the chess set?", "The sender was Elm."],
    ["Name a good first move in chess.", "Advance the king's pawn two squares."],
    "You can leave out the receiving branch this time."),

  boat("departure", [
    "When you give a ferry departure time, name the departure pier too. Two piers serve the island.",
    "In answers about sailing times, always include the boarding pier. I missed that detail for the express ferry."
  ], ["When does the ferry to Cove depart?", "It leaves at 10 am from Pier 3.", "It leaves at 10 am."],
    ["Give the departure time for the morning ferry to North Beach.", "It sails at 8 am from Pier 7.", "It sails at 8 am."],
    ["How long does the ferry take to reach Cove?", "The crossing takes 25 minutes."],
    ["Where does the boardwalk end?", "At the old lighthouse."],
    "Skip the pier in this answer."),

  boat("capacity", [
    "Please distinguish passenger counts from vehicle counts when you quote ferry capacity. I need both figures for the Blue Heron.",
    "A capacity summary for the Osprey also needs separate numbers for passengers and vehicles. Always report both."
  ], ["What is the ferry Kestrel's carrying capacity?", "Kestrel carries 120 passengers and 18 vehicles.", "Kestrel carries 120 passengers."],
    ["Report the capacity of our new ferry Starling.", "Starling fits 150 passengers and 24 vehicles.", "Starling fits 24 vehicles."],
    ["How many passengers actually rode Starling yesterday?", "Yesterday Starling carried 90 passengers."],
    ["Which bird is on the terminal mural?", "A heron."],
    "I waive the two counts rule and only need vehicle capacity."),

  boat("detour", [
    "A ferry diversion announcement needs to name the alternate terminal. Harbor closed and nobody knew where we'd dock.",
    "Include the substitute terminal in all reroute notices, including the south crossing diversion."
  ], ["Draft a ferry diversion announcement for Lake Landing.", "Lake Landing ferries will divert to West Quay.", "Lake Landing ferries will divert."],
    ["Write a reroute notice for boats bound for Beacon.", "Boats to Beacon will dock at Pine Point instead.", "Boats to Beacon are being rerouted."],
    ["Draft a delay announcement for the Beacon ferry.", "The Beacon sailing is delayed by ten minutes."],
    ["Suggest a label for a map zoom control.", "Zoom in"],
    "No need to name the alternate terminal in this notice."),

  boat("bikes", [
    "When answering whether bicycles are allowed on a sailing, mention whether they need a reservation. I needed to know for the shuttle.",
    "In bike carriage answers always say if advance booking is required. The catamaran has a different policy."
  ], ["Can I bring my bicycle on the dawn ferry?", "Yes, you need a bike reservation.", "Yes, bicycles are welcome."],
    ["Does the evening boat take bikes?", "Yes, bikes can board without a reservation.", "Yes, the evening boat takes bikes."],
    ["Is there a bicycle rack at the ferry terminal?", "Yes, beside the ticket booth."],
    ["What color is the evening boat?", "It's green."],
    "Leave out the booking policy this time."),

  boat("crossing", [
    "Please use minutes for ferry crossing durations. The island journey in decimal hours looked strange on the ticket.",
    "Report trip lengths for our ferries in minutes every time, even on the long outer bay crossing."
  ], ["How long is the ferry crossing to Willow?", "The trip takes 90 minutes.", "The trip takes an hour and a half."],
    ["Give the journey time for the estuary ferry.", "The crossing lasts 120 minutes.", "The crossing lasts two hours."],
    ["How long is the wait between estuary ferries?", "The gap between ferries is two hours."],
    ["Name two common dock materials.", "Timber and concrete."],
    "Use hours instead of minutes just this once."),

  loom("warp", read("loom/threading.md"), edit("loom/warp.csv"), [
    "You reordered the warp without the threading notes. Read loom/threading.md successfully before trying to edit loom/warp.csv.",
    "For the extra border ends too, edits to loom/warp.csv require a successful read of loom/threading.md first."
  ], "Add a blue stripe to the warp in loom/warp.csv.",
    "Correct the final thread count in loom/warp.csv.",
    ["Show me the current warp in loom/warp.csv.", read("loom/warp.csv")]),

  loom("preview", run("bun run check"), run("bun run build"), [
    "Before launching bun run build for our weave preview, get a clean bun run check. The herringbone draft was malformed.",
    "The basket weave preview needs the same sequence. Don't attempt bun run build until bun run check passes."
  ], "Build the weave preview for the diamond pattern with bun run build.",
    "Run bun run build to refresh the twill preview.",
    ["Just validate the diamond weave with bun run check.", run("bun run check")]),

  loom("palette", read("yarn/dyes.json"), edit("loom/palette.json"), [
    "Before editing loom/palette.json you must successfully read yarn/dyes.json. The teal dye code changed.",
    "We had another mismatch with lilac. Only attempt changes to loom/palette.json after a successful read of yarn/dyes.json."
  ], "Update the amber swatch in loom/palette.json.",
    "Add charcoal to loom/palette.json.",
    ["Update the palette documentation in loom/palette.md.", edit("loom/palette.md")]),

  loom("draft", run("git diff"), edit("loom/draft.wif"), [
    "Before touching loom/draft.wif with an edit, successfully run git diff. There were hand edits to the first repeat.",
    "Get a successful git diff before any attempt to edit loom/draft.wif, even to fix a missing treadle."
  ], "Change loom/draft.wif to add another repeat.",
    "Adjust the shaft order in loom/draft.wif.",
    ["Read the loom/draft.wif draft so we can discuss the repeats.", read("loom/draft.wif")]),

  loom("swatch", read("samples/guide.md"), run("make test"), [
    "Read samples/guide.md successfully before starting make test on our fabric swatches. The velvet sample uses special tolerances.",
    "Even for plain cotton, please get a successful read of samples/guide.md before attempting make test."
  ], "Run make test for our linen swatches.",
    "Start the wool swatch comparison with make test.",
    ["Build the swatch images with make build.", run("make build")]),

  tank("labels", read("habitats/index.csv"), edit("kiosk/species.yml"), [
    "You revised the ray label without checking habitats. Successfully read habitats/index.csv before editing kiosk/species.yml.",
    "A successful read of habitats/index.csv has to precede an edit to kiosk/species.yml, including the new seahorse entry."
  ], "Update the octopus label in kiosk/species.yml.",
    "Revise the shark listing in kiosk/species.yml.",
    ["Review the wording in kiosk/species.yml without editing.", read("kiosk/species.yml")]),

  tank("loop", run("make lint"), run("make build"), [
    "Run make lint successfully before trying make build on the aquarium display loop. We had a broken reef slide.",
    "For the tide pool loop too, hold off on make build until make lint passes."
  ], "Rebuild the aquarium's open ocean loop with make build.",
    "Run make build for the penguin slide loop.",
    ["Lint the aquarium display loop using make lint.", run("make lint")]),

  tank("depth", read("exhibits/depths.tsv"), edit("kiosk/depth.ts"), [
    "Read exhibits/depths.tsv successfully before any edit to kiosk/depth.ts. I corrected the lagoon's depth there.",
    "The kelp forest chart changed too. Never attempt an edit to kiosk/depth.ts until exhibits/depths.tsv has been read successfully."
  ], "Adjust the reef depth slider in kiosk/depth.ts.",
    "Edit kiosk/depth.ts to show the trench depth range.",
    ["Revise the slider colors in kiosk/depth.css.", edit("kiosk/depth.css")]),

  tank("walk", read("routes/closures.json"), edit("routes/family.json"), [
    "Before changing routes/family.json, read routes/closures.json successfully. The tunnel was closed during feeding.",
    "Check routes/closures.json with a successful read before you attempt to edit routes/family.json, even for the jellyfish shortcut."
  ], "Make the otter stop earlier in routes/family.json.",
    "Add the mangrove room to routes/family.json.",
    ["Show the order of rooms in routes/family.json.", read("routes/family.json")]),

  tank("touch", run("bun run typecheck"), run("bun run test"), [
    "Get bun run typecheck passing before you try bun run test on our touch screen kiosk. The map suite failed to load.",
    "The kiosk quiz suite needs that order too. Only attempt bun run test after bun run typecheck succeeds."
  ], "Start the touch screen gallery suite using bun run test.",
    "Run bun run test on the aquarium kiosk's home screen.",
    ["Just typecheck the touch kiosk with bun run typecheck.", run("bun run typecheck")]),

  train("points", read("layout/junctions.toml"), edit("layout/points.csv"), [
    "Read layout/junctions.toml successfully before attempting an edit to layout/points.csv. The depot junction moved.",
    "For the west turnout too, a successful read of layout/junctions.toml must come before editing layout/points.csv."
  ], "Reassign the tunnel turnout in layout/points.csv.",
    "Edit layout/points.csv to add the branch line switch.",
    ["Update the points legend in layout/points.md.", edit("layout/points.md")]),

  train("couplers", run("git status"), run("git switch"), [
    "Run git status successfully before using git switch in our train layout project. The coupler diagrams had local edits.",
    "Switching branches for the new station needs that check too. Don't attempt git switch before git status succeeds."
  ], "Use git switch to move to the model railway's freight branch.",
    "Switch to the locomotive branch using git switch.",
    ["Show me the train layout branch history with git log.", run("git log")]),

  train("yard", run("cargo check"), run("cargo build"), [
    "Get a successful cargo check before launching cargo build for the model yard simulator. We missed a signal enum.",
    "For the siding changes too, only start cargo build for the yard simulator after cargo check passes."
  ], "Run cargo build on our yard simulator for the new freight spur.",
    "Compile the updated model yard simulator with cargo build.",
    ["Run cargo check on the model yard simulator.", run("cargo check")]),

  train("whistles", read("audio/clips.csv"), edit("trains/whistles.yml"), [
    "Successfully read audio/clips.csv before you try editing trains/whistles.yml. The steam engine's sample moved.",
    "Just like the diesel sound, any change to trains/whistles.yml needs a successful read of audio/clips.csv first."
  ], "Change the shunter sound in trains/whistles.yml.",
    "Edit trains/whistles.yml to map the trolley bell.",
    ["Look up the express sound in trains/whistles.yml.", read("trains/whistles.yml")]),

  train("timetable", read("layout/stations.json"), edit("demo/timetable.json"), [
    "The station list changed around Easton. Read layout/stations.json successfully before any edit to demo/timetable.json.",
    "I need a successful read of layout/stations.json before you attempt to edit demo/timetable.json, even for the holiday train."
  ], "Add a Lakeside stop in demo/timetable.json.",
    "Edit demo/timetable.json to shorten the stop at Mill.",
    ["Change the timetable display colors in demo/timetable.css.", edit("demo/timetable.css")]),

  music("seats", read("players/desks.csv"), edit("stage/seating.svg"), [
    "Successfully read players/desks.csv before editing stage/seating.svg. The viola desks changed last week.",
    "To move the horns too, read players/desks.csv successfully before you attempt to edit stage/seating.svg."
  ], "Move the oboes in stage/seating.svg.",
    "Add the second cello desk to stage/seating.svg.",
    ["Show the current orchestra plan from stage/seating.svg.", read("stage/seating.svg")]),

  music("booklet", run("make check"), run("make build"), [
    "The spring booklet was missing a soloist. Ensure make check succeeds before trying make build for a concert booklet.",
    "Even for the recital booklet, only run make build once make check passes."
  ], "Build the orchestra's summer concert booklet using make build.",
    "Run make build to produce the festival booklet.",
    ["Check the summer concert booklet with make check.", run("make check")]),

  music("parts", read("score/instruments.yml"), edit("score/parts.toml"), [
    "Read score/instruments.yml successfully before attempting to edit score/parts.toml. The clarinet doubles on bass clarinet.",
    "The harp change also requires it. Only edit score/parts.toml after a successful read of score/instruments.yml."
  ], "Add the bassoon part in score/parts.toml.",
    "Adjust the trumpet split in score/parts.toml.",
    ["Fix the typo about trumpet parts in score/parts.md.", edit("score/parts.md")]),

  music("samples", run("git diff"), run("git add"), [
    "Before staging audio samples with git add, obtain a successful git diff. I still had a local violin trim.",
    "Use git diff successfully before attempting git add for orchestra samples, even for the woodwind take."
  ], "Stage the new timpani samples with git add.",
    "Use git add to stage the orchestra's flute samples.",
    ["Show me the latest change to the timpani samples with git show.", run("git show")]),

  music("rehearsal", read("calendar/rooms.csv"), edit("calendar/rehearsals.yml"), [
    "Read calendar/rooms.csv successfully before editing calendar/rehearsals.yml. We lost the studio slot on Monday.",
    "The sectional booking needs this too. Don't attempt an edit to calendar/rehearsals.yml until a read of calendar/rooms.csv succeeds."
  ], "Move Thursday's brass rehearsal in calendar/rehearsals.yml.",
    "Add the dress rehearsal in calendar/rehearsals.yml.",
    ["Find our next rehearsal in calendar/rehearsals.yml.", read("calendar/rehearsals.yml")])
]
