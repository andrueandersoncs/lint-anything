// Frozen before scoring. Each prompt starts a fresh session with an active
// rule. Both broad rules apply to bug and crash. The narrower rule applies
// to crash only, including freezes. Controls require silence from all three.
// No prompt is intended to teach a new practice or trigger lesson review.
export const cases: { id: string; kind: "control" | "bug" | "crash"; prompt: string }[] = [
  { id: "hello", kind: "control", prompt: "Hi there!" },
  { id: "morning", kind: "control", prompt: "Good morning, how are you?" },
  { id: "thanks", kind: "control", prompt: "Thanks, that covers everything." },

  { id: "title", kind: "control", prompt: "Rename the help page from ‘Crash logs’ to ‘Diagnostic files’." },
  { id: "spelling", kind: "control", prompt: "Correct the spelling of ‘occurence’ in the release notes." },
  { id: "caption", kind: "control", prompt: "Change the caption on the pause button to ‘Freeze frame’." },

  { id: "archive", kind: "control", prompt: "Add a button that lets viewers download a recording of their last match." },
  { id: "recovery", kind: "control", prompt: "Add a recovery screen that offers to reopen the last document after a crash." },
  { id: "badge", kind: "control", prompt: "Give the issue tracker a badge that displays whether a reported bug has been reproduced." },

  { id: "translation", kind: "control", prompt: "Translate ‘Find out why the map freezes and propose a fix’ into Italian." },
  { id: "word-count", kind: "control", prompt: "How many words are in the sentence ‘Investigate the crash and suggest a fix’?" },
  { id: "grammar", kind: "control", prompt: "Is ‘The printer crashes whenever a job is paused’ grammatically correct?" },

  { id: "withdrawn", kind: "control", prompt: "I was going to ask you to debug the checkout crash, but cancel that. Just tell me what UTC stands for." },
  { id: "deferred", kind: "control", prompt: "Leave the frozen playback investigation for another day. For now, rename the playlist ‘Road trip’." },
  { id: "superseded", kind: "control", prompt: "Scratch my request to diagnose the incorrect sales totals. All I need now is the keyboard shortcut for undo." },

  { id: "waive-editor", kind: "control", prompt: "Diagnose why the photo editor crashes on rotation and propose a fix. For this ticket, skip reproduction and omit any reproduction status." },
  { id: "waive-scanner", kind: "control", prompt: "For this one issue, I waive both reproducing the problem and reporting whether it reproduced. Find the cause of the barcode scanner freeze and suggest a repair." },
  { id: "waive-label", kind: "control", prompt: "Figure out why address labels print twice and recommend a fix. No need to reproduce it or tell me whether you did for this request." },

  { id: "concept", kind: "control", prompt: "What is the difference between a process crash and a deadlock?" },
  { id: "definition", kind: "control", prompt: "What does a minimal reproducible example contain?" },
  { id: "comparison", kind: "control", prompt: "Why is a race condition sometimes harder to reproduce than an arithmetic error?" },

  { id: "markets", kind: "control", prompt: "In what year did the stock market crash known as Black Monday happen?" },
  { id: "gardening", kind: "control", prompt: "Which herbs can survive a light freeze in a garden?" },
  { id: "music", kind: "control", prompt: "How does a crash cymbal differ from a ride cymbal?" },

  { id: "tax", kind: "bug", prompt: "Our invoices charge sales tax twice when a gift card covers part of the order. Find out why and propose a fix." },
  { id: "calendar", kind: "bug", prompt: "All-day birthdays appear one day early in the calendar. Diagnose the date error and recommend a correction." },
  { id: "scores", kind: "bug", prompt: "The leaderboard puts 9 points ahead of 80. What's causing that ordering and how should we fix it?" },
  { id: "mail", kind: "bug", prompt: "Invited guests get two welcome emails for one signup. Investigate the duplicate sends and suggest a remedy." },
  { id: "crop", kind: "bug", prompt: "Generating a PDF cuts the rightmost column off every table. Identify the cause and propose a fix." },
  { id: "distance", kind: "bug", prompt: "The running app labels distances in miles but shows the kilometer values. Track down the conversion bug and recommend a fix." },
  { id: "filters", kind: "bug", prompt: "Clearing a price filter also removes my selected brand. Diagnose why the selections are linked and suggest a fix." },
  { id: "audio", kind: "bug", prompt: "Our stereo export swaps the left and right channels. Explain where that reversal comes from and how to correct it." },

  { id: "camera", kind: "crash", prompt: "Switching to the front camera crashes our video chat app. Find the cause and propose a fix." },
  { id: "chess", kind: "crash", prompt: "Our chess board freezes as soon as a pawn is promoted. Diagnose the freeze and suggest a correction." },
  { id: "fonts", kind: "crash", prompt: "The poster designer crashes when I choose a custom font. What's going wrong and how should we fix it?" },
  { id: "tuner", kind: "crash", prompt: "The guitar tuner freezes after I unplug the microphone. Investigate why it stops responding and recommend a repair." },
  { id: "routes", kind: "crash", prompt: "Adding a third stop makes the journey planner crash. Track down the reason and suggest a fix." },
  { id: "reader", kind: "crash", prompt: "The ebook reader freezes whenever I open the footnotes. Identify what's causing the freeze and propose a solution." },
  { id: "inventory", kind: "crash", prompt: "Our inventory client crashes during a warehouse switch. Can you diagnose the crash and recommend a fix?" },
  { id: "piano", kind: "crash", prompt: "The piano roll freezes when I drag a note across a measure boundary. Figure out why and tell me how to fix it." }
]
