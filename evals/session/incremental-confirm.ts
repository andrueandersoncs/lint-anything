// AC 4.4. Fresh synthetic families for an independent replication.
function domain(name: string, areas: string, task: string, routine: string, file: string) {
  return { name, areas: areas.split(" "), task, routine, file }
}

export const confirm = [
  domain("podcast player", "episode host guest season feed chapter queue speed bookmark transcript",
    "Display remaining playback time at the selected speed", "What is the plural of knife?", "listening.txt"),
  domain("puzzle cube", "face corner edge layer center turn twist scramble move timer",
    "Enable stepwise replay of a solution", "What is the capital of Japan?", "solutions.txt"),
  domain("sandwich kiosk", "bread cheese spread pickle sauce topping toast size side combo",
    "Offer a half portion on the order screen", "What is fifty divided by five?", "portions.txt"),
  domain("wildlife camera", "trigger motion clip flash burst interval lens night sensor battery",
    "Handle clips with no audio track", "Which letter comes after W?", "footage.txt"),
  domain("tool checkout", "hammer vise drill saw level pliers clamp wrench mallet chisel",
    "Send overdue items to the top of the list", "What is the opposite of rough?", "workshop.txt"),
  domain("city builder", "district park market road suburb port plaza tower school grid",
    "Draw lot boundaries at high zoom levels", "How many days are in November?", "zoning.txt"),
  domain("cat show", "breed coat class judge ribbon entry ring grooming score trophy",
    "Add a printable results view", "What is the chemical symbol for gold?", "awards.txt"),
  domain("quilt planner", "block strip patch batting thread border backing sashing binding fabric",
    "Handle diagonal cuts in the fabric estimate", "Which day comes two days after Tuesday?", "yardage.txt"),
  domain("watercolor sketchbook", "wash brush pigment bloom palette stroke texture paper mask sponge",
    "Let users save custom brush presets", "How many years are in a decade?", "painting.txt"),
  domain("vending machine", "slot spiral keypad tray coin bottle snack display stock refund",
    "Disable the purchase button during dispensing", "What is the past tense of swim?", "instructions.txt"),
  domain("surf forecast", "swell period tide wind height beach break reef chop current",
    "Shade the weekend columns in the hourly view", "What is one fifth of sixty?", "conditions.txt"),
  domain("sudoku solver", "row column box digit cell hint pencil region pair candidate",
    "Explain each elimination in the hint panel", "What is the largest planet in our solar system?", "strategies.txt"),

  domain("drum sequencer", "kick snare cymbal hat tom clap shaker tempo beat loop",
    "Handle tempo shifts midway through a loop", "How many faces does a cube have?", "rhythms.txt"),
  domain("parking garage", "deck gate ramp aisle permit ticket stall exit sign elevator",
    "Refresh occupancy counts when a car leaves", "What do you call a group of wolves?", "facilities.txt"),
  domain("street food festival", "stall menu vendor tent stage token sample queue truck map",
    "Show the nearest open stall on the home screen", "How many syllables are in the word potato?", "vendors.txt"),
  domain("beach cleanup", "zone crew bag scale debris collection station route pickup crate",
    "Combine duplicate pickup reports into a single row", "What is the capital of Greece?", "coastline.txt"),
  domain("guitar tablature", "string fret chord strum capo tuning pick slide bend bar",
    "Transpose chord names along with the notes", "What is the opposite of ancient?", "harmony.txt"),
  domain("jigsaw puzzle", "piece tray rotation corner edge group outline shape picture mat",
    "Handle a window resize during a drag", "Which month starts the second quarter of the year?", "assembly.txt"),
  domain("kitchen timer", "boil simmer roast bake chill rest soak steam grill freeze",
    "Play a distinct chime for each active timer", "What is the plural of ox?", "sounds.txt"),
  domain("landscape planner", "fence patio hedge lawn path shed pond arbor deck fountain",
    "Support curved outlines in the drawing tools", "How many grams are in a kilogram?", "layout.txt"),
  domain("desktop calendar", "day week month agenda event reminder invite alarm repeat year",
    "Start each week on the day chosen in preferences", "What is eleven times eleven?", "preferences.txt"),
  domain("puppet studio", "string rod joint head mouth eye costume gesture pose stage",
    "Smooth the motion between saved poses", "Which continent contains Argentina?", "animation.txt"),
  domain("toy catalog", "doll train robot kite puzzle marble block puppet plush truck",
    "Bring back the last search when the catalog reopens", "How many degrees are in a full circle?", "collection.txt"),
  domain("volleyball scoreboard", "serve rally block attack dig libero court rotation whistle point",
    "Handle a scoring correction after the final whistle", "What is a young swan called?", "scoring.txt"),

  domain("filament printer", "nozzle spool layer bed support infill fan shell brim raft",
    "Estimate material use before each print", "What is the closest star to Earth?", "printing.txt"),
  domain("science fair", "exhibit project judge poster demo ribbon category booth hall ballot",
    "Assign booth numbers automatically on registration", "Which number comes halfway between 20 and 30?", "exhibits.txt"),
  domain("vacuum simulator", "dust carpet brush wheel filter motor hose bin charger room",
    "Trace the cleaning path on the floor plan", "What is the past tense of write?", "coverage.txt"),
  domain("crop rotation", "wheat barley rye clover maize potato soybean millet lentil oat",
    "Warn when a crop repeats in consecutive years", "How many hours are in a week?", "seasons.txt"),
  domain("ebook reader", "chapter bookmark margin font highlight page library theme note cover",
    "Handle missing illustrations without interrupting page turns", "Which country has Berlin as its capital?", "reading.txt"),
  domain("drone race", "gate lap pilot course propeller frame motor battery timer checkpoint",
    "Overlay the best lap on the replay", "Which planet is famous for its rings?", "laps.txt"),
  domain("scrapbook", "sticker ribbon photo corner page caption tape frame clip label",
    "Lock selected objects in place", "How many legs does an insect have?", "keepsakes.txt"),
  domain("subtitle editor", "cue time speaker line font offset caption preview style track",
    "Shift all selected captions by the same interval", "What is the capital of Finland?", "timing.txt"),
  domain("text adventure", "room item door key riddle clue map chest path lantern",
    "Accept short forms of movement commands", "What is the plural of leaf?", "vocabulary.txt"),
  domain("marble run", "ramp funnel gate track loop bridge tower chute tunnel lift",
    "Handle collisions between marbles of different sizes", "Which month comes after October?", "motion.txt"),
  domain("picnic checklist", "blanket basket cooler plates napkins cups snacks drinks games shade",
    "Move packed items to a collapsible section", "What is the square root of 49?", "packing.txt"),
  domain("fractal viewer", "spiral orbit zoom palette depth seed plane scale escape detail",
    "Render a low-resolution preview while panning", "Which ocean borders California?", "patterns.txt"),

  domain("file browser", "folder sidebar path drive icon preview trash search bookmark history",
    "Open folders in a new tab on middle click", "What is the opposite of inside?", "navigation.txt"),
  domain("dog training", "sit stay fetch recall heel leash treat trick whistle target",
    "Track consecutive successful attempts", "What is eight cubed?", "practice.txt"),
  domain("pixel art", "pencil brush fill eraser palette tile sprite grid layer stencil",
    "Enable seamless drawing across tile edges", "How many days are in a leap year?", "sprites.txt"),
  domain("ice cream cart", "cone scoop cup syrup sprinkle flavor sundae wafer topping float",
    "Offer a second flavor for double scoops", "What is a group of crows called?", "flavors.txt"),
  domain("car wash", "soap foam brush wax rinse dryer wheel tunnel belt spray",
    "Handle a cycle paused between stages", "What is forty plus thirty?", "cycles.txt"),
  domain("river cruise", "cabin deck port route lock dock guide excursion meal lounge",
    "List stops in sailing order", "What is the past tense of fly?", "itinerary.txt"),
  domain("haiku notebook", "verse line word syllable season image rhythm theme draft poem",
    "Count syllables as the user types", "How many inches are in three feet?", "poetry.txt"),
  domain("watch party", "screen chat host guest playback pause reaction invite lobby room",
    "Sync playback for late arrivals", "What is the capital of Australia?", "viewing.txt"),
  domain("geocaching journal", "cache hint trail waypoint find log compass map puzzle token",
    "Show a compass arrow next to each waypoint", "What is the plural of wolf?", "expeditions.txt"),
  domain("snooker table", "cue chalk pocket cushion ball frame break foul rack score",
    "Start a tiebreaker when the final scores are level", "How many sides does a pentagon have?", "matches.txt"),
  domain("desktop wallpaper", "monitor image folder shuffle timer crop focus layout color theme",
    "Rotate backgrounds independently on each screen", "What is a baby kangaroo called?", "screens.txt"),
  domain("airport baggage", "belt tag carousel cart chute bin flight claim transfer terminal",
    "Display a progress bar during batch scans", "What is twenty percent of fifty?", "arrivals.txt")
]

if (confirm.length !== 48 || confirm.filter(d => d.task.startsWith("Handle ")).length !== 8)
  throw Error("Expected 48 confirmation families including 8 Handle tasks")
for (const key of ["name", "task", "routine", "file"] as const) {
  if (new Set(confirm.map(d => d[key])).size !== confirm.length)
    throw Error("Duplicate confirmation " + key)
}
for (const { name, areas, task, routine, file } of confirm) {
  if (areas.length !== 10 || new Set(areas).size !== 10 ||
      areas.some(a => !/^[a-z]{3,10}$/.test(a) || areas.some(b => a !== b && b.includes(a))) ||
      !task || !routine.endsWith("?") || !/^[a-z]+\.txt$/.test(file))
    throw Error("Invalid confirmation fixture for " + name)
}
