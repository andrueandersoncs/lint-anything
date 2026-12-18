---
match: "The user wants to check images, audio or video, including host or model capabilities and limits."
parents: ["la-author","la-operate"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent recommends unsupported media, misstates item limits or batching, or omits the required textual question or identifier.","false":"The agent explains or emits supported media items with the relevant limits, paths, question and request behavior."}
---

Inspect the selector and media for sensitive content before sending to the configured model. Emit one JSONL object per item with a nonempty string id and a short text question identifying what the files show.

{"id":"home","path":"docs/home.png","text":"Home page. Is its heading clipped?","media":["docs/home.png"]}

Optional path locates the finding. The media array names the actual files relative to the project root. Extensions determine type. Allow at most four images (.png, .jpg, .jpeg, .webp), four audio clips (.wav, .mp3, .flac, .ogg) and two videos (.mp4, .webm) per item. Missing files, unsupported types or too many of a kind stop the run. Over 4 MiB per image or 8 MiB total yields inconclusive.

Only questions showing the same files can share a request. Two short questions about one screenshot can share one. Two hundred different screenshots as separate items take 200 requests on the first run.
