---
parents: [la-files]
match: >
  The user wants to select or judge images, screenshots, audio or video with lint-anything, or asks about media format, size limits, batching or invalid media items.
evidence: [prompt]
enforce: {event: stop}
criteria:
  "true": The agent recommends unsupported media, misstates item limits or batching, or omits the required textual question or identifier.
  "false": The agent explains or emits supported media items with the relevant limits, paths, question and request behavior.
---
For each media item emit one JSONL object with nonempty string id and text, for example `{"id":"home","path":"docs/home.png","text":"Screenshot of the home page. Is the heading clipped?","media":["docs/home.png"]}`. Keep the question short and identify what the files show. The optional path locates a finding. The media array names the actual files relative to the project root. Screen them for sensitive content before sending to the configured model.

Extensions determine type. Allow at most four images (.png, .jpg, .jpeg, .webp), four audio clips (.wav, .mp3, .flac, .ogg) and two videos (.mp4, .webm) per item. Missing files, unsupported types and too many of a kind stop the run. Over 4 MiB per image or 8 MiB total yields inconclusive.

Only items showing the same files share a request. Two questions about the same screenshot can share one. Two hundred distinct screenshots as separate items cost 200 requests on the first run.
