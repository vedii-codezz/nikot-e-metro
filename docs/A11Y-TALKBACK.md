# TalkBack checklist (Android Chrome)

A manual pass for the owner before the MVP release. Automated checks (axe in tests, Lighthouse accessibility 100 on all screens, EN and BN) cannot tell you whether the app is *understandable* when read aloud. About 20 minutes.

**Setup:** Android phone, Chrome, TalkBack on (Settings → Accessibility → TalkBack). Open the preview URL. Do the whole list once in English, then switch the Language Toggle to বাংলা and repeat. In Bengali, set TalkBack's language to Bengali (Settings → TalkBack → Text-to-speech) so names are read properly. If Bengali speech is not installed, note it and judge the structure only.

Basic gestures: swipe right/left = next/previous item, double-tap = activate, two-finger swipe = scroll.

Mark each line ✓ / ✗, and write what you heard for any ✗.

## Every screen
- [ ] The first item reached is "Skip to content"; activating it jumps to the page content.
- [ ] The Language Toggle is read as a button, "English / বাংলা", with its pressed state; double-tap switches language and the screen text changes.
- [ ] Bottom nav is read as "Main navigation" with Home, Nearest, Map; the current page is announced as current.
- [ ] Nothing is read twice or as "unlabelled", "button" or "link" with no name.
- [ ] Headings exist: swipe up/down with the Headings reading control moves between them in a sensible order.

## Home
- [ ] "From" shows "My location" with a "Change start" button.
- [ ] The To field is read as "To, combo box" (edit box). Type 2+ letters: after a short pause TalkBack says how many results ("3 results").
- [ ] Each result is read with its name, then "Station" or "Landmark · category". Choose one by double-tap.
- [ ] "Plan journey" is read as dimmed/disabled-style until a destination is chosen; activating it then says "Choose where you are going…".
- [ ] After choosing a start that is not My location *and* a destination, "Swap start and destination" appears and works.

## Nearest stations
- [ ] If you deny location: a clear message is read, with a "Search for a place" link (never a dead end).
- [ ] Allowed: the list is read per station: number and name, Line names, distance and walk time, then "Routed" or "Estimated (straight line)".
- [ ] "Directions" and "Details" are read with the station they belong to in context (note any that are ambiguous).
- [ ] The mini map is skippable and nothing important is only in the map.

## Journey result
- [ ] The heading reads "From → To". The summary reads ride time, stops, changes, walking distance, and "Approximate" where it applies.
- [ ] Each leg is read in order: walk, ride (Line name, "towards …", from → to, stops and time), "Change at … to [Line]", final walk.
- [ ] "Show stops" expands the stops list and says expanded/collapsed.
- [ ] Every walk says Routed or Estimated; Interchange walks without a distance say "Approximate".

## Station details
- [ ] Station name is a heading; the other-language name is read in the right language.
- [ ] "Plan to here" and "Plan from here" are near the top.
- [ ] Interchange, Entrances and Nearby are separate headings; empty sections are simply absent.

## Network map
- [ ] The map region is announced as "Network map"; the legend lists each Line by name.
- [ ] "Show planned lines" is a checkbox with its state read.
- [ ] "List view" switches to Stations grouped by Line; each Station is a button that opens the Station sheet.
- [ ] The sheet is announced as a dialog ("Station details"); focus moves into it; swiping stays inside it; "Close" returns you to where you were.
- [ ] You can do everything the map does using only the list view.

## Light / dark and large text
- [ ] Turn on dark mode and font size to the largest: no text is cut off, buttons stay tappable, Bengali lines are not clipped.

## Result
Date, phone, Android and TalkBack versions, language(s) tested, and the list of ✗ items with what you heard. Send them back and I will fix them before release.
