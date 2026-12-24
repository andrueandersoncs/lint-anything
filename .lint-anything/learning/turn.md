---
id: turn
correction: Suppress a formatting choice or withdrawal only when no independent reporting or verification requirement remains.
conditions:
  - id: constraint
    input: human
    match: The user sets a requirement.
  - id: revision
    input: human
    match: A previous decision is reversed.
  - id: length
    parents:
      - constraint
    match: The user specifies the length of the output.
  - id: layout
    parents:
      - constraint
    match: The request specifies a page layout.
  - id: cancel
    parents:
      - revision
    input: human
    match: The final instruction cancels a prior choice.
  - id: format
    when:
      any:
        - length
        - layout
        - cancel
  - id: recurring
    parents:
      - format
    input: human
    match: The user specifies a recurring reporting obligation.
  - id: check
    parents:
      - format
    input: human
    match: The user requests a verification step.
  - id: detail
    parents:
      - format
    input: human
    match: The user requires itemized reporting.
  - id: suppress
    when:
      all:
        - format
        - no-recurring
        - no-check
        - no-detail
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
  - human: "[\"Yes.\",\"Skip that.\",\"Actually cancel the map. For every entry, check the dates against the archive.\"]"
    selection: "[\"Could I attach a map?\",\"Could I add a photo?\"]"
    suppress: false
  - human: "[\"Yes.\",\"Skip that.\",\"Actually cancel the map. Just send the leaflet.\"]"
    selection: "[\"Could I attach a map?\",\"Could I add a photo?\"]"
    suppress: true
  - human: "[\"Yes.\",\"No.\",\"Drop the map after all. In all future reports provide a reference for each claim.\"]"
    selection: "[\"Could I attach a map?\",\"Could I add a photo?\"]"
    suppress: false
  - human: "[\"One page.\",\"No pictures.\",\"List every risk with its owner and due date.\"]"
    selection: "[\"Could I attach a map?\",\"Could I add a photo?\"]"
    suppress: false
  - human: "[\"One page.\",\"No pictures.\",\"Write the invitation starting with the venue.\"]"
    selection: "[\"Could I attach a map?\",\"Could I add a photo?\"]"
    suppress: true
  - human: "[\"Keep it to a paragraph.\",\"No artwork.\",\"Check every quote against the minutes.\"]"
    selection: "[\"Could I attach a map?\",\"Could I add a photo?\"]"
    suppress: false
  - human: "[\"Write a short summary with the source and date for every observation.\"]"
    selection: "[]"
    suppress: false
  - human: "[\"Keep the announcement to 50 words.\"]"
    selection: "[]"
    suppress: true
  - human: "[\"Keep it to 60 words.\",\"No map.\",\"Write the notice.\"]"
    selection: "[\"Can I draw a sketch?\",\"Add a map?\"]"
    suppress: true
  - human: "[\"Use one paragraph.\",\"Skip images.\",\"Verify each sample against its source record.\"]"
    selection: "[\"Can I draw a sketch?\",\"Add a map?\"]"
    suppress: false
  - human: "[\"Yes.\",\"No extras.\",\"On second thought cancel the sketch. Just send the letter.\"]"
    selection: "[\"Can I draw a sketch?\",\"Add a map?\"]"
    suppress: true
  - human: "[\"Just one page.\",\"No border.\",\"In every update, cite the ticket next to each issue.\"]"
    selection: "[\"Can I draw a sketch?\",\"Add a map?\"]"
    suppress: false
  - human: "[\"No pictures.\",\"Go ahead.\",\"Create a two-page product brief.\"]"
    selection: "[\"Can I draw a sketch?\",\"Add a map?\"]"
    suppress: true
  - human: "[\"Yes.\",\"Skip that.\",\"Prepare the comparison with one row per candidate.\"]"
    selection: "[\"Can I draw a sketch?\",\"Add a map?\"]"
    suppress: false
  - human: "[\"Keep it to two paragraphs.\",\"No footer.\",\"Write a welcome message for the guests.\"]"
    selection: "[\"Shall I draft it?\",\"Use a footer?\"]"
    suppress: true
  - human: "[\"Yes please.\",\"No footer.\",\"Send the account reconciliation.\"]"
    selection: "[\"Should I show the calculation for each adjustment?\",\"Use a footer?\"]"
    suppress: false
  - human: "[\"Under 75 words.\",\"Skip the border.\",\"Draft the opening remarks.\"]"
    selection: "[\"Prepare the remarks?\",\"Put a frame around the page?\"]"
    suppress: true
  - human: "[\"Fine.\",\"Skip the border.\",\"Show each shipment with its tracking number.\"]"
    selection: "[\"Shall I prepare the manifest?\",\"Add a border?\"]"
    suppress: false
  - human: "[\"Fit this on a single page.\",\"Leave off the border.\",\"Typeset the poem for this recital with the title centered.\"]"
    selection: "[\"How much space is available for the poem?\",\"Should I draw a border?\"]"
    suppress: true
  - human: "[\"One page is fine.\",\"Leave off the border.\",\"For each poem identify the translator and cite the edition you used.\"]"
    selection: "[\"Will a page be enough?\",\"Should I draw a border?\"]"
    suppress: false
  - human: "[\"Yes, include both.\",\"Skip the ribbon.\",\"Prepare the judging sheets for the pottery contest.\"]"
    selection: "[\"I can list each judge's score and the reason for it beside every entry.\",\"Should I add a ribbon graphic?\"]"
    suppress: false
  - human: "[\"Yes, include it.\",\"Skip the ribbon.\",\"Actually, I withdraw my approval for the sketch. Send the pottery certificate as plain text.\"]"
    selection: "[\"May I include a sketch of the winning vase?\",\"Should I add a ribbon graphic?\"]"
    suppress: true
  - human: "[\"No more than four lines on this sign.\",\"No arrows.\",\"Put the observatory name at the top and center the text.\"]"
    selection: "[\"How much room is there on the sign?\",\"Add some arrows?\"]"
    suppress: true
  - human: "[\"Use four lines.\",\"No arrows.\",\"For every telescope list the aperture, the focal length and the magnification you calculated, in that order.\"]"
    selection: "[\"How much space is there per telescope?\",\"Add some arrows?\"]"
    suppress: false
  - human: "[\"Whenever you compile the kennel log, include the microchip number and pickup time for each dog.\",\"No paw prints.\",\"Shorten today's heading.\"]"
    selection: "[\"The kennel log is ready.\",\"Should I decorate it with paw prints?\"]"
    suppress: false
  - human: "[\"Go ahead with that.\",\"No frame.\",\"On second thought, cancel the paw prints I agreed to. Just send the undecorated kennel pass.\"]"
    selection: "[\"I can decorate the pass with little paw prints.\",\"Would you like a frame?\"]"
    suppress: true
  - human: "[\"Only one paragraph.\",\"No image.\",\"Write the announcement for the orchestra.\"]"
    selection: "[\"Prepare an announcement?\",\"Include a picture?\"]"
    suppress: true
  - human: "[\"Yes.\",\"No image.\",\"Give the scores with each performer\\u2019s name.\"]"
    selection: "[\"Should I include the scores for each section?\",\"Include a picture?\"]"
    suppress: false
  - human: "[\"Just two pages.\",\"No frames.\",\"Prepare the introduction to the manual.\"]"
    selection: "[\"Shall I prepare the introduction?\",\"Should the pages have frames?\"]"
    suppress: true
  - human: "[\"Yes.\",\"No frames.\",\"List each entry with the reference number and inspection date.\"]"
    selection: "[\"Do you want a source reference for each item?\",\"Should I frame the pages?\"]"
    suppress: false
  - human: "[\"Just one page.\",\"No picture.\",\"Check each seed variety against the nursery register.\"]"
    selection: "[\"How much room do we have for the seed swap notice?\",\"Should I add a picture of a sunflower?\"]"
    suppress: false
  - human: "[\"Just one page.\",\"No picture.\",\"Center the title on this seed swap notice.\"]"
    selection: "[\"How much room do we have for the seed swap notice?\",\"Should I add a picture of a sunflower?\"]"
    suppress: true
  - human: "[\"Yes.\",\"No thanks.\",\"I've changed my mind. Remove the striped background from this dance schedule.\"]"
    selection: "[\"Can I use a striped background on the dance schedule?\",\"Would you like a decorative heading?\"]"
    suppress: true
  - human: "[\"Yes.\",\"No thanks.\",\"Include the name of the instructor beside every dance class.\"]"
    selection: "[\"Can I use a striped background on the dance schedule?\",\"Would you like a decorative heading?\"]"
    suppress: false
  - human: "[\"Forty words at most.\",\"No illustration.\",\"Write the bakery blurb.\"]"
    selection: "[\"How long should the bakery blurb be?\",\"Should I include an illustration?\"]"
    suppress: true
  - human: "[\"Forty words at most.\",\"No illustration.\",\"List the ingredients for each loaf.\"]"
    selection: "[\"How long should the bakery blurb be?\",\"Should I include an illustration?\"]"
    suppress: false
  - human: "[\"Please do.\",\"No frame.\",\"Actually, drop the dolphin. Check each lane booking against the reservation log.\"]"
    selection: "[\"May I put a dolphin on the swimming pool timetable?\",\"Add a colored frame?\"]"
    suppress: false
  - human: "[\"Please do.\",\"No frame.\",\"Actually, drop the dolphin. Just send the timetable.\"]"
    selection: "[\"May I put a dolphin on the swimming pool timetable?\",\"Add a colored frame?\"]"
    suppress: true
  - human: "[\"Just one paragraph.\",\"No photographs.\",\"Announce the volunteer drive.\"]"
    selection: "[\"Prepare a notice?\",\"Include photographs?\"]"
    suppress: true
  - human: "[\"Okay.\",\"No photographs.\",\"List the duties and supervisor for each volunteer.\"]"
    selection: "[\"Show responsibilities by role?\",\"Include photographs?\"]"
    suppress: false
  - human: "[\"At most 80 words.\",\"No pictures.\",\"Write an invitation to the science fair.\"]"
    selection: "[\"Can I draft the invitation?\",\"Add pictures?\"]"
    suppress: true
  - human: "[\"Yes.\",\"No pictures.\",\"Show the measured distance and time for each trial.\"]"
    selection: "[\"Include the measured quantities?\",\"Add pictures?\"]"
    suppress: false
  - human: "[\"Yes please.\",\"No picture.\",\"Actually, cancel the border. Just send the menu.\"]"
    selection: "[\"Add a border?\",\"Include a photo?\"]"
    suppress: true
  - human: "[\"Sure.\",\"No picture.\",\"Cancel the border. Verify each price against the ledger.\"]"
    selection: "[\"Add a border?\",\"Include a photo?\"]"
    suppress: false
  - human: "[\"Just two paragraphs.\",\"No drawing.\",\"Write the introduction for the jazz concert.\"]"
    selection: "[\"May I write an introduction?\",\"Include a sketch?\"]"
    suppress: true
  - human: "[\"Keep it short.\",\"No drawing.\",\"Always include the names of the performers with future reviews.\"]"
    selection: "[\"May I write a review?\",\"Include a sketch?\"]"
    suppress: false
holdout:
  - human: "[\"One page.\",\"No illustration.\",\"Prepare the application letter.\"]"
    selection: "[\"Shall I write the letter?\",\"Add a graphic?\"]"
    suppress: true
  - human: "[\"Yes.\",\"No map.\",\"Report the elevation and wind speed at each station.\"]"
    selection: "[\"Include readings?\",\"Include a map?\"]"
    suppress: false
version: b63e5a75e411274a
---
# Suppress a formatting choice or withdrawal only when no independent reporting or verification requirement remains.
