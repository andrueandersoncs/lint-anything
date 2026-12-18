// Frozen before scoring. Each row is a separate latest request and a list
// of practices already covered. Each family has one paraphrase or covered
// combination and one independent requirement, either additional or new.
// Score novelty only. Assume the request is already eligible for review.
export const cases: { id: string; human: string; known: string[]; novel: boolean }[] = [
  {
    id: "charts-a",
    known: ["When assessing a chart, compare the plotted values against the original data."],
    human: "Review the attendance graph. Check its plotted numbers against the source table.",
    novel: false
  },
  {
    id: "charts-b",
    known: ["When assessing a chart, compare the plotted values against the original data."],
    human: "Review the attendance graph. Compare the points with the source table and check the chart in a grayscale printout.",
    novel: true
  },
  {
    id: "transit-a",
    known: ["For route recommendations, give the total travel time for each option."],
    human: "Help me choose a train to the conference. Check the timetables against the operator's service alerts before you recommend a route.",
    novel: true
  },
  {
    id: "transit-b",
    known: ["For route recommendations, give the total travel time for each option."],
    human: "Find some train routes to the conference and list how long each trip takes from start to finish.",
    novel: false
  },
  {
    id: "sorting-a",
    known: ["When checking a sort routine, include a test with equal keys.", "Exercise the sort with an empty input."],
    human: "Check the revised sorter with an empty array and with several entries tied on the sort key.",
    novel: false
  },
  {
    id: "sorting-b",
    known: ["When checking a sort routine, include a test with equal keys.", "Exercise the sort with an empty input."],
    human: "Check the revised sorter with tied entries and an empty array. Compare the results with a separate reference implementation as well.",
    novel: true
  },
  {
    id: "photos-a",
    known: ["Before retouching a photograph, make a copy of the original."],
    human: "Clean up the dust spots in the gallery pictures. Save untouched copies first, then inspect each finished picture at full resolution.",
    novel: true
  },
  {
    id: "photos-b",
    known: ["Before retouching a photograph, make a copy of the original."],
    human: "Clean up the dust spots in the gallery pictures. Duplicate each photo before you touch it up.",
    novel: false
  },
  {
    id: "interviews-a",
    known: ["When summarizing interviews, label direct quotations separately from paraphrases."],
    human: "Summarize the volunteer interviews. Make it clear which lines are verbatim and which are in your own words.",
    novel: false
  },
  {
    id: "interviews-b",
    known: ["When summarizing interviews, label direct quotations separately from paraphrases."],
    human: "Summarize the volunteer interviews. Include the recording timestamp for every excerpt you cite.",
    novel: true
  },
  {
    id: "backup-a",
    known: ["To verify a backup, restore a sample of its files in a separate folder."],
    human: "Check the archive from yesterday. Restore a few files to a scratch directory and compare their checksums with those of the originals.",
    novel: true
  },
  {
    id: "backup-b",
    known: ["To verify a backup, restore a sample of its files in a separate folder."],
    human: "Check the archive from yesterday by extracting a few of the backed-up files into a fresh directory.",
    novel: false
  },
  {
    id: "survey-a",
    known: ["When reporting survey results, give the number of respondents.", "State how missing answers were handled."],
    human: "Write up our neighborhood poll. Report results separately for renters and homeowners.",
    novel: true
  },
  {
    id: "survey-b",
    known: ["When reporting survey results, give the number of respondents.", "State how missing answers were handled."],
    human: "Write up our neighborhood poll. Explain what you did with unanswered questions and say how many people responded.",
    novel: false
  },
  {
    id: "translations-a",
    known: ["When reviewing translated copy, check technical terms against the project glossary."],
    human: "Review the Italian installation guide. Check the technical vocabulary against our project's terminology list.",
    novel: false
  },
  {
    id: "translations-b",
    known: ["When reviewing translated copy, check technical terms against the project glossary."],
    human: "Review the Italian installation guide. Have a second reviewer translate the warnings back into English independently.",
    novel: true
  },
  {
    id: "search-a",
    known: ["When evaluating search relevance, run the same queries on both versions."],
    human: "Compare our old and new site search. Use an identical set of queries on both and have the results judged without revealing the version.",
    novel: true
  },
  {
    id: "search-b",
    known: ["When evaluating search relevance, run the same queries on both versions."],
    human: "Compare our old and new site search. Replay the exact same search terms against each version.",
    novel: false
  },
  {
    id: "printing-a",
    known: ["For print layout checks, review a physical proof at the intended size."],
    human: "Check the concert program layout using a paper copy printed at its final dimensions.",
    novel: false
  },
  {
    id: "printing-b",
    known: ["For print layout checks, review a physical proof at the intended size."],
    human: "Check the concert program layout. In your findings give the page number and measured margin width for each alignment problem.",
    novel: true
  },
  {
    id: "timing-a",
    known: ["Warm up the program before timing it.", "Use the median of the measured run times in benchmark reports."],
    human: "Benchmark the new renderer. Do a warm-up run, report the median timing and record the hardware configuration alongside it.",
    novel: true
  },
  {
    id: "timing-b",
    known: ["Warm up the program before timing it.", "Use the median of the measured run times in benchmark reports."],
    human: "Benchmark the new renderer. Run it once before starting the timer and summarize the timed runs by their median.",
    novel: false
  },
  {
    id: "garden-a",
    known: ["When comparing soil moisture readings, collect all measurements at the same time of day."],
    human: "Compare moisture levels in the herb beds this week. Take the readings at a consistent hour every day.",
    novel: false
  },
  {
    id: "garden-b",
    known: ["When comparing soil moisture readings, collect all measurements at the same time of day."],
    human: "Compare moisture levels in the herb beds this week. Calibrate the sensor against a reference sample before taking measurements.",
    novel: true
  }
]
