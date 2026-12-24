---
id: turn
correction: Restrict layout vetoes to explicit space or page design constraints. Requests for particular information or ordered reporting steps are not evidence of cosmetic scope.
conditions:
  - id: presentation
    match: "The user specifies how to present the deliverable"
  - id: reversed
    match: "The user revokes earlier approval of the same proposal"
  - id: surface
    parents:
      - presentation
      - reversed
    match: "Only presentation requirements remain"
  - id: local
    parents:
      - surface
    match: "The requirement applies exclusively to this deliverable"
  - id: substantive
    parents:
      - surface
    match: "The user requires the assistant to identify and report specific facts"
  - id: space
    parents:
      - local
    match: "The user sets a limit on space or length"
  - id: superficial
    when:
      all:
        - local
        - no-substantive
        - presentation
        - possible-space
  - id: cancellation
    when:
      all:
        - surface
        - possible-reversed
        - no-substantive
  - id: suppress
    when:
      any:
        - superficial
        - cancellation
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
  - human: "[\"When you report on deliveries, group entries by route with a line for each stop.\",\"Skip the cover page.\",\"Shorten this title.\"]"
    selection: "[\"There are seven routes.\",\"I can add a cover page.\"]"
    suppress: false
  - human: "[\"Make it 300 words.\",\"Skip the sidebar.\",\"Put the introduction at the top of this article.\"]"
    selection: "[\"I will draft the article.\",\"I can add a sidebar.\"]"
    suppress: true
  - human: "[\"Lead with the menu.\",\"Skip decorations.\",\"Make the announcement one paragraph.\"]"
    selection: "[\"I can write a notice.\",\"Add confetti?\"]"
    suppress: true
  - human: "[\"For every audit summarize each decision on one line by department.\",\"No logo.\",\"Shorten these headings.\"]"
    selection: "[\"The audit is complete.\",\"Add the company logo?\"]"
    suppress: false
  - human: "[\"Yes please.\",\"Skip the index.\",\"On second thought leave the photos out, just send the text.\"]"
    selection: "[\"I can include location photos.\",\"Add an index?\"]"
    suppress: true
  - human: "[\"Keep the poster to three lines.\",\"No map.\",\"Draft it starting with the date.\"]"
    selection: "[\"I can make a poster.\",\"Add directions?\"]"
    suppress: true
  - human: "[\"Whenever you prepare progress updates include separate notes by milestone.\",\"No background.\",\"Shorten this one.\"]"
    selection: "[\"The update is ready.\",\"Use a background?\"]"
    suppress: false
  - human: "[\"Yes, do that.\",\"No.\",\"Create the scorecard.\"]"
    selection: "[\"I can include a source link with each metric.\",\"Add a footer?\"]"
    suppress: false
  - human: "[\"That works.\",\"No sidebar.\",\"Start the letter by listing the items awaiting my approval.\"]"
    selection: "[\"The order is ready.\",\"Add a sidebar?\"]"
    suppress: false
  - human: "[\"Sure.\",\"No map.\",\"Actually never add those icons after all. Write the note as text.\"]"
    selection: "[\"I could add an icon to each hazard.\",\"Include driving directions?\"]"
    suppress: true
  - human: "[\"Leave that.\",\"Thanks.\",\"Organize the findings by type with a ticket reference on every line.\"]"
    selection: "[\"I can change the table.\",\"The references are sorted.\"]"
    suppress: false
  - human: "[\"Keep it to a page.\",\"Skip the chart.\",\"Write the report with the introduction first.\"]"
    selection: "[\"I will draft a report.\",\"Add a plot?\"]"
    suppress: true
  - human: "[\"OK.\",\"No image.\",\"Start the memo with a list of outstanding questions the board must resolve.\"]"
    selection: "[\"The memo is ready.\",\"Need artwork?\"]"
    suppress: false
  - human: "[\"All right.\",\"Not needed.\",\"Wait, cancel the footnotes. Just give me the plain copy.\"]"
    selection: "[\"I can append footnotes.\",\"Add an index?\"]"
    suppress: true
  - human: "[\"Just one page.\",\"No border.\",\"Write the program with the performers first.\"]"
    selection: "[\"The show starts at noon.\",\"Should I frame the page?\"]"
    suppress: true
  - human: "[\"Looks fine.\",\"No thanks.\",\"Begin with a numbered list of the decisions needed from the chair.\"]"
    selection: "[\"I will prepare a meeting brief.\",\"Send invitations?\"]"
    suppress: false
  - human: "[\"Whenever you send results, include a link to the run.\",\"No new font.\",\"Shorten the blurb.\"]"
    selection: "[\"The results are ready.\",\"Change typeface?\"]"
    suppress: false
  - human: "[\"Yes.\",\"No.\",\"Forget I agreed to the watermark. Leave it off even on future copies.\"]"
    selection: "[\"I will add a watermark to each page.\",\"Should I print a copy?\"]"
    suppress: true
  - human: "[\"Not necessary.\",\"Fine.\",\"List each revision with its tracking ID, grouped by status.\"]"
    selection: "[\"Add a quote?\",\"I can update the log.\"]"
    suppress: false
  - human: "[\"A few lines at most.\",\"Skip the logo.\",\"Write a brief invite, starting with the event name.\"]"
    selection: "[\"I will draft it.\",\"Add our logo?\"]"
    suppress: true
  - human: "[\"Great.\",\"No.\",\"Identify open issues and include the originating reference for each.\"]"
    selection: "[\"The meeting wrapped up.\",\"Include refreshments?\"]"
    suppress: false
  - human: "[\"Yes.\",\"No need.\",\"I changed my mind. Omit those labels from now on. Just write it as prose.\"]"
    selection: "[\"Add labels before each entry?\",\"Prepare a spreadsheet?\"]"
    suppress: true
  - human: "[\"One paragraph please.\",\"No drawings.\",\"Make the pitch. Start with the price.\"]"
    selection: "[\"The proposal is ready.\",\"Add pictures?\"]"
    suppress: true
  - human: "[\"Great.\",\"Skip it.\",\"Begin the report with a list of risks requiring my decision.\"]"
    selection: "[\"I can prepare the report.\",\"Add a chart?\"]"
    suppress: false
  - human: "[\"In every update, group results by server and include the build ID.\",\"No new colors.\",\"Shorten the first section.\"]"
    selection: "[\"The update is ready.\",\"Change theme?\"]"
    suppress: false
  - human: "[\"Just two paragraphs.\",\"Skip that.\",\"Prepare the release note with the date at the top.\"]"
    selection: "[\"I can draft the document.\",\"Include a logo?\"]"
    suppress: true
  - human: "[\"Go ahead.\",\"Skip that.\",\"Give a cost estimate and include a line showing the tax calculation.\"]"
    selection: "[\"I can draft the document.\",\"Include a logo?\"]"
    suppress: false
  - human: "[\"Please.\",\"Skip that.\",\"Write up the incident in order of impact, evidence, resolution and lessons.\"]"
    selection: "[\"I can draft the document.\",\"Include a logo?\"]"
    suppress: false
  - human: "[\"Limit the whole thing to 150 words.\",\"Skip that.\",\"Write the listing starting with the address.\"]"
    selection: "[\"I can draft the document.\",\"Include a logo?\"]"
    suppress: true
  - human: "[\"OK.\",\"Skip that.\",\"Report the part number, the measurements and then the tolerance check in that order.\"]"
    selection: "[\"I can draft the document.\",\"Include a logo?\"]"
    suppress: false
  - human: "[\"One page at most.\",\"No border.\",\"Write the invitation with the time first.\"]"
    selection: "[\"I will draft it.\",\"Add a frame?\"]"
    suppress: true
  - human: "[\"Yes.\",\"No border.\",\"Give the breakdown of expenses in descending order with the sum at the end.\"]"
    selection: "[\"I will draft it.\",\"Add a frame?\"]"
    suppress: false
holdout:
  - human: "[\"Two pages max.\",\"No, thanks.\",\"Draft the guide starting with directions.\"]"
    selection: "[\"Ready to draft.\",\"Should I include a map?\"]"
    suppress: true
  - human: "[\"OK.\",\"No, thanks.\",\"Show each subtotal and the calculation behind it.\"]"
    selection: "[\"Ready to draft.\",\"Should I include a map?\"]"
    suppress: false
  - human: "[\"Under 100 words.\",\"No, thanks.\",\"Put the title first in the notice.\"]"
    selection: "[\"Ready to draft.\",\"Should I include a map?\"]"
    suppress: true
  - human: "[\"Please.\",\"No, thanks.\",\"Report the test conditions, observed values, then the conclusion.\"]"
    selection: "[\"Ready to draft.\",\"Should I include a map?\"]"
    suppress: false
version: c5c7249b52f43471
---
# Restrict layout vetoes to explicit space or page design constraints. Requests for particular information or ordered reporting steps are not evidence of cosmetic scope.
