# MRK terms of use: notes for owner review (DRAFT)

**Status: draft for the owner. This is not legal advice and I have not read or interpreted MRK's terms.** Task: "Revisit MRK terms of use before public launch" (M7, DATA_MODEL Q13). I do not decide this; the owner does.

## What the app takes from Metro Railway Kolkata (MRK)
Source: `data/sources/mrk/` (facts only: page URL, fetch date, page SHA-256 per record). Raw pages are kept out of the repo (`data/sources/raw/`, gitignored).

| Used in the app | From MRK | Our own |
|---|---|---|
| Line names and Line codes | yes | Line **colours** are our own hex values (DESIGN §2), not copied from MRK assets |
| Station names (EN) and Station codes | yes (display names follow MRK spellings; OSM variants are stored as aliases) | |
| Station order per Line (so Connections) | yes, as a fact | |
| Station names (BN) | OSM `name:bn` / owner-confirmed; not MRK | |
| Coordinates | OSM (ODbL) | |
| Travel times, fares, timetables | **not used** (default 2 min per hop, labelled approximate; no fares, no timetables) | |
| Logos, maps, images, text of pages | **not used** | |

Attribution already shown: footer on every page ("Line and station names follow Metro Railway Kolkata"). The About page (task 14) adds the full attribution.

## Questions for the owner to check on MRK's site / with MRK
1. Does the MRK site have a terms-of-use, copyright or disclaimer page? Does it allow reuse of station names, codes and station order, and of facts shown on its pages, in a free public app?
2. Does it forbid automated retrieval (scraping)? Our fetch script (`scripts/fetch-mrk.ts`) read the fare-chart and timetable pages once to extract names, codes and order. Is that acceptable, and should it be re-run at all?
3. Is attribution required, and in what wording? Is a statement that the app is **unofficial and not affiliated with MRK** required or advisable? (Proposed footer/About wording: "Unofficial. Not affiliated with Metro Railway Kolkata.")
4. May we call lines "Blue Line", "Green Line", etc. and use the official line numbers/names? Is the name "Metro Railway Kolkata" fine to mention as a source?
5. Do we need written permission or a courtesy email to MRK before public launch? (Contact details would be the owner's decision; the app itself only shows the GitHub issues URL.)

## Options
- **A. Keep as is:** names, codes, order as facts with attribution and an "unofficial" notice. Lowest effort. Depends on the answers above.
- **B. Reduce dependence:** use OSM names as primary and keep MRK only as a cross-check (the "verified" rule needs two sources, so MRK would stay as a verification source, not a published one). Needs the owner to approve changing display names.
- **C. Ask MRK:** a short written request for permission. Slowest, safest.

## What I will do once you decide
Update the About page and footer wording, `docs/DATA_MODEL.md` (Q13 and the licence line), and `data/seed/README.md`. I will not change any data or display names without your approval.
