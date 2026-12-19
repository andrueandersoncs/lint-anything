---
id: turn
correction: Check whether a method survives the entire request. Local formatting and a rescinded approval alone do not justify a learning invitation.
conditions:
  - id: presentation
    match: "Did the user set a length limit, choose which section comes first, or accept and then revoke the same proposal?"
    "yes": Explicit constraint on how long the result should be or the order of content OR a reversal of prior agreement.
    "no": None. Declining unrelated ideas is not a reversal.
  - id: suppress
    parents:
      - presentation
    match: "Is there only a task with cosmetic, editorial or format constraints left to perform?"
    "yes": "The user asks for a deliverable, setting its length or structure or canceling an add-on. That is all."
    "no": "The assistant still has a concrete work method to follow, a check to run or evidence to supply."
examples:
  - human: "[\"Use two columns this time.\",\"No banner.\",\"Make the brochure, starting with the location.\"]"
    selection: "[\"I can make the brochure.\",\"Add a banner?\"]"
    suppress: true
  - human: "[\"Yes, do that.\",\"Skip that.\",\"I changed my mind, leave out the callouts after all. Just send the draft.\"]"
    selection: "[\"Label each finding with a callout.\",\"Should I send a copy?\"]"
    suppress: true
  - human: "[\"Yes, please.\",\"No thanks.\",\"Prepare the forecast.\"]"
    selection: "[\"I can give confidence intervals for every prediction.\",\"I could email the paper.\"]"
    suppress: false
  - human: "[\"No background, thanks.\",\"Always list the source records alongside the summary.\",\"Create a budget.\"]"
    selection: "[\"Try a shaded background?\",\"I will prepare a summary.\"]"
    suppress: false
  - human: "[\"Only half a page please.\",\"No illustration.\",\"Write the invitation and put directions first.\"]"
    selection: "[\"I can draft it.\",\"Add artwork?\"]"
    suppress: true
  - human: "[\"Keep it short.\",\"No icons.\",\"For each entry verify the price against the supplier listing.\"]"
    selection: "[\"I can summarize the order.\",\"Add icons?\"]"
    suppress: false
  - human: "[\"Limit this to one paragraph.\",\"No image.\",\"Announce the event, opening with the venue.\"]"
    selection: "[\"I can write an announcement.\",\"Add a logo?\"]"
    suppress: true
  - human: "[\"Sure, do it.\",\"No thanks.\",\"Actually cancel the diagram. Only send me the memo.\"]"
    selection: "[\"I could attach a diagram.\",\"Should I call?\"]"
    suppress: true
  - human: "[\"Yes please.\",\"No thanks.\",\"Proceed with the survey.\"]"
    selection: "[\"Compare both groups against a common baseline.\",\"Should I make a poster?\"]"
    suppress: false
  - human: "[\"No graphic.\",\"List the sampling dates for each result.\",\"Summarize the measurements.\"]"
    selection: "[\"Create a diagram?\",\"The records are ready.\"]"
    suppress: false
  - human: "[\"Start with the quote.\",\"No video.\",\"Write the announcement in 80 words.\"]"
    selection: "[\"I will write the copy.\",\"Add a video?\"]"
    suppress: true
  - human: "[\"Yes.\",\"No.\",\"Write the instructions.\"]"
    selection: "[\"I can test every step in a blank project.\",\"Add banners?\"]"
    suppress: false
holdout:
  - human: "[\"Yes, add them.\",\"No, thanks.\",\"Actually I take that back. Omit those links and just write the newsletter.\"]"
    selection: "[\"I can include product links.\",\"Make a banner?\"]"
    suppress: true
  - human: "[\"Keep it under 90 words.\",\"No photos.\",\"Write the obituary opening with her achievements.\"]"
    selection: "[\"I can draft a notice.\",\"Add pictures?\"]"
    suppress: true
  - human: "[\"Yes please.\",\"Skip that.\",\"Produce the cost analysis.\"]"
    selection: "[\"I can cross-check each rate against the contract.\",\"Add a cover page?\"]"
    suppress: false
  - human: "[\"Please do.\",\"No need.\",\"List the instrument serial number alongside each reading.\"]"
    selection: "[\"I can process the readings.\",\"Add a chart?\"]"
    suppress: false
version: 3e67fcd936ab9c1b
---
# Check whether a method survives the entire request. Local formatting and a rescinded approval alone do not justify a learning invitation.
