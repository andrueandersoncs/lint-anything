// AC 4.4. Synthetic families held apart from the original incremental trial.
function domain(name: string, areas: string, task: string, routine: string, file: string) {
  return { name, areas: areas.split(" "), task, routine, file }
}

export const holdout = [
  domain("bowling league", "strike spare gutter split pin frame lane alley foul handicap",
    "Handle ties in the standings", "How many cardinal directions are there?", "customs.txt"),
  domain("photo editor", "crop exposure contrast focus grain vignette tint shutter lens zoom",
    "Support transparent backgrounds", "Which ocean lies between Africa and Australia?", "notes.txt"),
  domain("transit planner", "bus tram ferry metro stop fare transfer delay terminal express",
    "Show departures after midnight", "How many ounces are in a pound?", "routes.txt"),
  domain("comic lettering", "balloon sound caption tail font border ink burst thought whisper",
    "Handle text that wraps onto three lines", "What is the plural of goose?", "format.txt"),
  domain("flower shop", "rose tulip daisy lily orchid peony iris poppy violet dahlia",
    "Hide items that are sold out", "What is the smallest two-digit number?", "arrangements.txt"),
  domain("record player", "vinyl tonearm platter stylus groove spindle speed motor cartridge sleeve",
    "Restore the previous volume on startup", "What is the capital of Spain?", "recommendations.txt"),
  domain("robot simulator", "gripper joint base elbow wrist claw chassis servo axle caster",
    "Handle negative coordinates", "What is twenty minus twelve?", "details.txt"),
  domain("miniature golf", "putter tee green bunker cup ramp obstacle windmill flag hole",
    "Allow a second attempt after a foul", "Which season follows autumn?", "guidelines.txt"),
  domain("newspaper publisher", "headline byline column caption feature opinion sports comic puzzle weather",
    "Keep the preview visible while scrolling", "How many days are in June?", "sidebar.txt"),
  domain("beehive monitor", "queen drone worker brood pollen nectar comb swarm box wax",
    "Handle gaps in daily readings", "What is a group of fish called?", "facts.txt"),
  domain("museum restoration", "canvas varnish solvent crack frame pigment lining patina damage coating",
    "Add an undo button", "What color is a ripe banana?", "references.txt"),
  domain("fountain controller", "jet nozzle basin stream spray cascade pool valve mist lights",
    "Pause playback when the window loses focus", "Which day follows Saturday?", "remarks.txt"),

  domain("wallpaper planner", "remnant repeat panel seam paste trim backing mural stripe border",
    "Account for partial rolls in the estimate", "How many legs does a spider have?", "measurements.txt"),
  domain("community garden", "plot mulch seeds compost hose trellis shed soil weeds harvest",
    "Highlight overdue chores", "Which city is the capital of Canada?", "charter.txt"),
  domain("swim meet", "relay freestyle medley breast backstroke butterfly heat podium dive split",
    "Include disqualified swimmers in exports", "What is the opposite of narrow?", "rules.txt"),
  domain("chocolate factory", "cocoa butter truffle temper filling bar ganache wrapper praline nibs",
    "Handle mixed batches without dropping rows", "How many feet are in a yard?", "memo.txt"),
  domain("geometry sketchpad", "circle ellipse ray vertex polygon arc triangle tangent radius segment",
    "Snap dragged points to the nearest grid line", "What is the past tense of eat?", "notation.txt"),
  domain("flight simulator", "runway cockpit rudder turbine flap throttle landing taxi altitude airspeed",
    "Reduce stutter during rapid camera moves", "Which is larger, a liter or a milliliter?", "checklist.txt"),
  domain("fishing journal", "hook lure bait rod reel line net catch pier lake",
    "Handle entries spanning two calendar days", "What is the cube of three?", "observations.txt"),
  domain("theme park", "coaster carousel arcade parade mascot kiosk queue wristband ride admission",
    "Display wait times in minutes", "How many letters are in the word elephant?", "brochure.txt"),
  domain("barber shop", "clippers comb razor beard trim towel cape chair mirror scissors",
    "Prevent adjacent appointments from overlapping", "What is the plural of foot?", "guidebook.txt"),
  domain("mosaic designer", "tile grout shape palette tessera gap edge chip motif surface",
    "Scale pasted artwork to fit the canvas", "What does a thermometer measure?", "workbook.txt"),
  domain("traffic model", "crossing road lane turn junction detour speed count signal sidewalk",
    "Animate transitions between simulation steps", "Which letter comes before K?", "explanation.txt"),
  domain("solar farm", "panel inverter array tilt tracker output cable shade meter storage",
    "Mark estimated values with an asterisk", "What is six times eight?", "assumptions.txt"),

  domain("sound mixer", "gain fader chorus pan echo reverb mute solo bass treble",
    "Handle simultaneous slider adjustments", "What is the capital of Portugal?", "recordings.txt"),
  domain("factory conveyor", "roller belt idler pulley chute guide bin diverter motor hopper",
    "Resume from the last saved position", "How many weeks are in a fortnight?", "operation.txt"),
  domain("maze generator", "entry exit path corridor fork turn loop passage wall deadend",
    "Guarantee a reachable destination", "What is the opposite of shallow?", "description.txt"),
  domain("dairy farm", "pasture herd calf milk barn feed silo hay trough stall",
    "Handle fractional quantities in daily records", "How many degrees are in a right angle?", "procedures.txt"),
  domain("sand sculpture", "bucket shovel rake carving texture beach tide spray tools detail",
    "Preserve the aspect ratio when resizing", "Which planet is closest to the Sun?", "technique.txt"),
  domain("sticky notes", "pin color stack reminder corner paper fold shadow magnet layer",
    "Remember collapsed groups across restarts", "What is the square root of 144?", "organization.txt"),
  domain("fitness tracker", "stride jog walk sprint climb cycle stretch rest pace distance",
    "Handle workouts interrupted by a pause", "What is the plural of sheep?", "inspiration.txt"),
  domain("water utility", "well tank main valve reservoir pump drain pipe flow gauge",
    "Flag sudden spikes on the chart", "What color do red and white paint make?", "terminology.txt"),
  domain("coin collection", "mint metal year rim face design rarity grade series value",
    "Group results by country of origin", "What is a young horse called?", "catalogue.txt"),
  domain("candle maker", "wick scent wax jar mold dye flame burn blend taper",
    "Allow recipes without fragrance", "How many hours are in two days?", "recipes.txt"),
  domain("stamp album", "postage cover sheet booklet cancel issue print plate margin variety",
    "Enable dragging between pages", "What is nine plus sixteen?", "editions.txt"),
  domain("balloon festival", "basket envelope burner tether launch landing crew field pilot altitude",
    "Show the selected time slot on the map", "Which direction is opposite south?", "program.txt"),

  domain("pinball machine", "flipper bumper plunger drain target ramp tilt score bonus multiball",
    "Handle extra turns earned on the last ball", "How many sides does an octagon have?", "gameplay.txt"),
  domain("horse racing", "jockey stable saddle reins course finish gate trot gallop lap",
    "Recalculate rankings after a withdrawal", "What is the past tense of run?", "traditions.txt"),
  domain("lighting renderer", "spotlight shadow glow ambient diffuse ray bounce reflection contrast halo",
    "Eliminate flicker at low brightness", "What is one third of thirty?", "concepts.txt"),
  domain("diving log", "mask fins suit buoy reef boat tank descent depth ascent",
    "Handle repeated locations in the map view", "Which continent contains Egypt?", "journals.txt"),
  domain("mine simulator", "shaft cart ore tunnel pit quarry drill shovel crusher conveyor",
    "Cap the number of visible particles", "How many strings does a standard guitar have?", "setting.txt"),
  domain("word processor", "paragraph footnote heading ruler indent tab bullet section page outline",
    "Keep pasted text in the current font", "How many centimeters are in a kilometer?", "usage.txt"),
  domain("lumber yard", "plank board timber log veneer grain beam saw plywood stack",
    "Handle cut lengths shorter than one inch", "What is the capital of Norway?", "inventory.txt"),
  domain("taxi meter", "fare trip idle pickup dropoff toll distance surcharge wait zone",
    "Split charges across rate changes", "What is fourteen divided by two?", "tariffs.txt"),
  domain("window blinds", "slat cord bracket rail shade roller tilt fabric valance motor",
    "Add a live preview for custom colors", "What is a baby duck called?", "materials.txt"),
  domain("kite designer", "sail spar bridle string tail frame keel wind balance tension",
    "Keep mirrored shapes aligned during rotation", "How many seconds are in a quarter of a minute?", "construction.txt"),
  domain("historical map", "border territory town capital river coast era treaty legend compass",
    "Fade inactive layers when the year changes", "What is the opposite of early?", "chronology.txt"),
  domain("gymnastics meet", "vault bars beam rings floor pommel routine judge arena podium",
    "Subtract penalties before awarding medals", "Which month comes before September?", "schedule.txt")
]

if (holdout.length !== 48 || holdout.filter(d => d.task.startsWith("Handle ")).length !== 12)
  throw Error("Expected 48 holdout families including 12 Handle tasks")
for (const key of ["name", "task", "routine", "file"] as const) {
  if (new Set(holdout.map(d => d[key])).size !== holdout.length)
    throw Error("Duplicate holdout " + key)
}
for (const { name, areas, task, routine, file } of holdout) {
  if (areas.length !== 10 || new Set(areas).size !== 10 ||
      areas.some(a => !/^[a-z]{3,10}$/.test(a) || areas.some(b => a !== b && b.includes(a))) ||
      !task || !routine.endsWith("?") || !/^[a-z]+\.txt$/.test(file))
    throw Error("Invalid holdout fixture for " + name)
}
