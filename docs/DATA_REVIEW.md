# Data review (M3)

Prepared overnight 2026-12-10/11 for the owner's spot-check (M3 task 9). **Nothing has been written to the
database and every seed row is `verified = false`.** The tables below the line "Generated summary" come from
`node scripts/generate-seed.ts` and are rewritten on each run; everything above it is hand-written.

## Morning summary

- Done (committed on `main`, **not pushed**): tasks 1, 3–8: schema + migrations, data READMEs, CSV reader/writer,
  OSM snapshot (`scripts/fetch-osm.ts`), MRK facts (`scripts/fetch-mrk.ts`), seed generator + this review
  (`scripts/generate-seed.ts`), integrity tests on the real seed. Lint, typecheck and 115 tests green.
- **Blocked: task 2 (apply migrations to Neon).** The pooled host in `DATABASE_URL` does not resolve from this
  machine (`getaddrinfo EAI_AGAIN`, both inside and outside the sandbox), while `neon.tech` and other hosts resolve.
  Please check the host in `.env.local` against the Neon console (endpoint renamed or typo?) and whether
  `npm run db:migrate` works from your machine. I did not query external DNS services with your hostname.
- **Waiting for you: task 9.** Seed: 5 Lines, 56 Stations, 58 StationLines, 53 Connections, 2 Interchanges,
  203 entrances. Where both sources agree: 49/56 Stations, 47/53 Connections, 2/2 Interchanges.
- Tomorrow, after your approval: tasks 10–12 (seed script, `pg_trgm` Bengali spike, Landmarks).

## Where the data came from

- **OpenStreetMap** (Overpass, snapshot in `data/sources/osm/`, ODbL): stations, entrances, `route=subway`
  relations with their stop positions, and `stop_area` relations (OSM's own station ↔ stop ↔ entrance links).
- **Metro Railway Kolkata**: the current site (mtp.indianrailways.gov.in) has no station pages; the MRK
  "Passenger info" pages it links to live on `oldmtp.indianrailways.gov.in`. Used: the **fare chart** (one
  station-to-station matrix per Line → official codes and Line order, plus code→name legends) and the **Line
  timetable pages** (more legends). Facts with URL, date and page SHA-256 per record in `data/sources/mrk/`.
- MRK publishes **no Bengali names** and no Line codes on these pages, so Bengali names are OSM-only (shown for
  your review, never compared) and Line codes are OSM's route `ref` (`Blue`, `Green`, …).

## Decisions needed from you

1. **Approve the candidates.** If the sample below looks right, I run `node scripts/generate-seed.ts
   --approved=<date>`: rows where MRK and OSM agree become `verified = true` with that `verified_at`; the rest stay
   unverified (not routable) until fixed.
2. **Name conflicts:** Shobhabazar / *Shobhabazar Sutanuti*, Jai Hind Bimanbandar / *Jai Hind*, Majherhat /
   *Majerhat* (MRK / *OSM*). The seed currently shows the OSM name. Which name should the app show (the other can
   go in `aliases`)?
3. **Orange Line names missing on MRK** for `KRWG`, `KBST`, `KBGA` (OSM: Ritwik Ghatak, Barun Sengupta,
   Beleghata). Accept OSM names, or give me an official source?
4. **Kavi Subhash:** Blue `KKVS` and Orange `KKSO` are separate OSM stations 119 m apart. MRK's Orange fare matrix
   uses `KKSO` in its header but `KKVS` in its rows. No Interchange is seeded. Is it an Interchange (and is the
   walk in-station or between buildings)?
5. **Shahid Khudiram – Kavi Subhash (Blue):** MRK's Blue fare matrix includes it; the OSM Blue route stops at
   Shahid Khudiram. The Connection is seeded but not a candidate. Approve it on MRK alone, or leave it unroutable?
6. **Code mismatches** (6 Blue + Yellow `KJHD` + Orange `KRWG`, see "code" below): `station_code` uses the MRK
   code everywhere. OK?
7. **Bengali names:** all 56 come from OSM; please skim them (e.g. Sealdah's OSM Bengali name includes
   "মেট্রো স্টেশন", "metro station"). Line Bengali names are empty for all 5 Lines (TODO: please supply or
   point me to a source).
8. **Station lat/lon:** OSM tags no entrance as main (`entrance=main`). Only Baranagar, Sealdah and Howrah have a
   single entrance, so they use it; the other stations use the station node (`platform_lat/lon` is always the
   node). Two Dakshineshwar entrances are *named* "Main Gate" but not tagged; I did not infer from names. Keep it
   this way for now?

## Conflict table (short)

| # | What | MRK | OSM | Seed now | Routable after approval? |
|---|---|---|---|---|---|
| 1 | Shobhabazar name/code | Shobhabazar `KSHO` | Shobhabazar Sutanuti `KSBS` | OSM name, MRK code | Station no; its Connections no |
| 2 | Jai Hind name/code | Jai Hind Bimanbandar `KJHD` | Jai Hind `KJHB` | OSM name, MRK code | Station no; its Connection no |
| 3 | Majerhat spelling | Majherhat | Majerhat | OSM name | Station no; Connections yes |
| 4 | Orange names missing | `KRWG`, `KBST`, `KBGA`: no name | Ritwik Ghatak `KRWT`, Barun Sengupta, Beleghata | OSM names | Stations no; KRWG's Connections no |
| 5 | Kavi Subhash | `KKVS` (Blue) vs `KKSO` (Orange) | 2 stations, 119 m apart | 2 Stations, no Interchange | Orange: yes, but not linked to the other Lines; Blue station no |
| 6 | Blue south end | KKVS on Blue | route ends at Shahid Khudiram | Connection seeded | No |
| 7 | Blue codes | KDSW KBAR KDMI KBEL KSHY KSHO | KDKS KBRN KDUM KBGC KSMB KSBS | MRK codes | Yes (names agree), except Shobhabazar |
| 8 | Esplanade | one code `KESP` on Blue + Green | 2 nodes (Line 1, Line 2), same ref | 1 Station (Line 1 node) | Yes, Interchange candidate |
| 9 | Bengali names | none published | 56/56 present | OSM | Not compared; your skim (decision 7) |
| 10 | Line codes / BN names | none published | route `ref` / none | `Blue`…, BN empty | Lines: yes; BN TODO |

## Spot-check: 10 sample stations

Open each map link, check that the pin sits on the station (lat/lon) and that the names, Line and order look
right. "Candidate" = MRK and OSM agree on the Station row.

| # | Station (EN / BN) | Line #seq `code` | Where | Candidate | Why it is in the sample |
|---|---|---|---|---|---|
| 1 | Esplanade / এসপ্ল্যানেড | Blue #12 `KESP`, Green #9 `KESP` | [map](https://www.openstreetmap.org/?mlat=22.5636143&mlon=88.3512099#map=18/22.5636143/88.3512099) · [node/5421545051](https://www.openstreetmap.org/node/5421545051) | yes | Interchange Blue↔Green. OSM has two nodes (Line 1 / Line 2); seed uses the Line 1 node |
| 2 | Noapara / নোয়াপাড়া | Blue #3 `KNAP`, Yellow #1 `KNAP` | [map](https://www.openstreetmap.org/?mlat=22.6398418&mlon=88.3941343#map=18/22.6398418/88.3941343) · [node/5421551283](https://www.openstreetmap.org/node/5421551283) | yes | Interchange Blue↔Yellow, one OSM node |
| 3 | Kavi Subhash / কবি সুভাষ | Blue #26 `KKVS` | [map](https://www.openstreetmap.org/?mlat=22.4721697&mlon=88.397961#map=18/22.4721697/88.397961) · [node/5421533467](https://www.openstreetmap.org/node/5421533467) | no | Blue end station. Not on the OSM Blue route relation; matched by code `KKVS` |
| 4 | Kavi Subhash / কবি সুভাষ | Orange #1 `KKSO` | [map](https://www.openstreetmap.org/?mlat=22.4711093&mlon=88.3980989#map=18/22.4711093/88.3980989) · [node/11703389776](https://www.openstreetmap.org/node/11703389776) | yes | Orange end station, 119 m from Blue Kavi Subhash. Interchange? (decision 4) |
| 5 | Shobhabazar Sutanuti / শোভাবাজার সুতানুটি | Blue #7 `KSHO` | [map](https://www.openstreetmap.org/?mlat=22.595881&mlon=88.3651996#map=18/22.595881/88.3651996) · [node/5421546940](https://www.openstreetmap.org/node/5421546940) | no | MRK "Shobhabazar" `KSHO`, OSM "Shobhabazar Sutanuti" `KSBS`; matched by position |
| 6 | Jai Hind / জয় হিন্দ | Yellow #4 `KJHD` | [map](https://www.openstreetmap.org/?mlat=22.6473058&mlon=88.4373029#map=18/22.6473058/88.4373029) · [node/13088491840](https://www.openstreetmap.org/node/13088491840) | no | MRK "Jai Hind Bimanbandar" `KJHD`, OSM "Jai Hind" `KJHB`; matched by position |
| 7 | Majerhat / মাঝেরহাট | Purple #7 `KMJH` | [map](https://www.openstreetmap.org/?mlat=22.5191466&mlon=88.3236555#map=18/22.5191466/88.3236555) · [node/11699268226](https://www.openstreetmap.org/node/11699268226) | no | MRK "Majherhat", OSM "Majerhat" (spelling) |
| 8 | Ritwik Ghatak / ঋত্বিক ঘটক | Orange #7 `KRWG` | [map](https://www.openstreetmap.org/?mlat=22.5329995&mlon=88.3964191#map=18/22.5329995/88.3964191) · [node/13088485704](https://www.openstreetmap.org/node/13088485704) | no | No MRK name for `KRWG`; OSM "Ritwik Ghatak" `KRWT`; matched by position |
| 9 | Howrah / হাওড়া | Green #11 `HWHM` | [map](https://www.openstreetmap.org/?mlat=22.5830014&mlon=88.3419436#map=18/22.5830014/88.3419436) · [node/11699268224](https://www.openstreetmap.org/node/11699268224) | yes | lat/lon from its only entrance (125 m from the station node): is the point right? |
| 10 | Joka / জোকা | Purple #1 `KJKA` | [map](https://www.openstreetmap.org/?mlat=22.452347&mlon=88.3018236#map=18/22.452347/88.3018236) · [node/10296539478](https://www.openstreetmap.org/node/10296539478) | yes | Clean candidate (Purple end): names, code, order all agree |

To approve: tell me "approved" (with any corrections to decisions 2–8), and I will regenerate with the approval
date, re-run the integrity tests and continue with task 10.

<!-- generated:start (scripts/generate-seed.ts; do not edit by hand) -->
## Generated summary

Sources: OSM snapshot 2026-12-10T21:05:22.409Z, MRK facts 2026-12-10. Approval: not yet: every row has verified = false.

| Table | Rows | Candidates (MRK and OSM agree; entrances: OSM stop_area link) |
|---|---|---|
| lines | 5 | 5 |
| stations | 56 | 49 |
| station_lines | 58 | – |
| connections | 53 | 47 |
| interchanges | 2 | 2 |
| station_entrances | 203 | 199 |

## Conflicts and gaps (34)

### line (5)

| Subject | Detail |
|---|---|
| Blue Line | name_bn: TODO (neither MRK pages nor OSM routes have a Bengali Line name) |
| Green Line | name_bn: TODO (neither MRK pages nor OSM routes have a Bengali Line name) |
| Purple Line | name_bn: TODO (neither MRK pages nor OSM routes have a Bengali Line name) |
| Yellow Line | name_bn: TODO (neither MRK pages nor OSM routes have a Bengali Line name) |
| Orange Line | name_bn: TODO (neither MRK pages nor OSM routes have a Bengali Line name) |

### osm-join (4)

| Subject | Detail |
|---|---|
| Blue Line stop node/9144035336 | no stop_area; joined to nearest station way/535333554 (12 m) |
| Blue Line stop node/5421533679 | no stop_area; joined to nearest station way/469357608 (7 m) |
| Blue Line stop node/9144035337 | no stop_area; joined to nearest station way/469357608 (5 m) |
| Blue Line stop node/5421533680 | no stop_area; joined to nearest station way/535333554 (5 m) |

### order (1)

| Subject | Detail |
|---|---|
| Blue Line | MRK order (26) and OSM route (25 stops) differ |

### code (9)

| Subject | Detail |
|---|---|
| Blue Line KDSW Dakshineshwar | MRK code KDSW, OSM ref KDKS (https://www.openstreetmap.org/node/10036655361) |
| Blue Line KBAR Baranagar | MRK code KBAR, OSM ref KBRN (https://www.openstreetmap.org/node/8475640176) |
| Blue Line KDMI Dum Dum | MRK code KDMI, OSM ref KDUM (https://www.openstreetmap.org/node/5421537963) |
| Blue Line KBEL Belgachia | MRK code KBEL, OSM ref KBGC (https://www.openstreetmap.org/node/5421548359) |
| Blue Line KSHY Shyambazar | MRK code KSHY, OSM ref KSMB (https://www.openstreetmap.org/node/5421546974) |
| Blue Line KSHO Shobhabazar | MRK code KSHO, OSM ref KSBS (https://www.openstreetmap.org/node/5421546940) |
| Yellow Line KJHD JAI HIND BIMANBANDAR | MRK code KJHD, OSM ref KJHB (https://www.openstreetmap.org/node/13088491840) |
| Orange Line KKSO KAVI SUBHASH | MRK fare matrix uses KKSO in its header but KKVS in its rows |
| Orange Line KRWG | MRK code KRWG, OSM ref KRWT (https://www.openstreetmap.org/node/13088485704) |

### station (6)

| Subject | Detail |
|---|---|
| Blue Line KSHO Shobhabazar | matched to Shobhabazar Sutanuti (https://www.openstreetmap.org/node/5421546940) by position only |
| Blue Line KKVS Kavi Subhash | matched to Kavi Subhash (Blue Line) (https://www.openstreetmap.org/node/5421533467) but it is not on the OSM route |
| Green Line KESP Esplanade | same MRK code as on blue but OSM element node/11703282685; using node/5421545051 |
| Yellow Line KJHD JAI HIND BIMANBANDAR | matched to Jai Hind (https://www.openstreetmap.org/node/13088491840) by position only |
| Orange Line KRWG | matched to Ritwik Ghatak (https://www.openstreetmap.org/node/13088485704) by position only |
| KKSO Kavi Subhash | name repeats another station's; id "kavi-subhash-orange" (possible interchange?) |

### connection (1)

| Subject | Detail |
|---|---|
| Blue Line KSKD–KKVS | not adjacent on the OSM route |

### name (3)

| Subject | Detail |
|---|---|
| Purple Line KMJH MAJHERHAT | MRK "MAJHERHAT", OSM "Majerhat" (https://www.openstreetmap.org/node/11699268226) |
| Orange Line KBST | MRK name missing; OSM "Barun Sengupta" |
| Orange Line KBGA | MRK name missing; OSM "Beleghata" |

### entrance (2)

| Subject | Detail |
|---|---|
| OSM entrances | 6 not linked to a seeded station; skipped |
| OSM entrances | 4 joined to a station by distance (no stop_area): node/13748847573, node/13748847576, node/13748847577, node/13748847585 |

### coords (2)

| Subject | Detail |
|---|---|
| No OSM entrance | lat/lon = station node: kavi-subhash, howrah-maidan, dum-dum-cantonment, jessore-road, jai-hind, kavi-subhash-orange |
| Several entrances, none marked main | lat/lon = station node: dakshineshwar, noapara, dum-dum, belgachia, shyambazar, shobhabazar-sutanuti, girish-park, mahatma-gandhi-road, central, chandni-chowk, esplanade, park-street, maidan, rabindra-sadan, netaji-bhavan, jatin-das-park, kalighat, rabindra-sarobar, mahanayak-uttam-kumar, netaji, masterda-surya-sen, gitanjali, kavi-nazrul, shahid-khudiram, salt-lake-sector-v, karunamoyee, central-park, city-centre, bengal-chemical, salt-lake-stadium, phoolbagan, mahakaran, joka, thakurpukur, sakher-bazar, behala-chowrasta, behala-bazar, taratala, majerhat, satyajit-ray, jyotirindra-nandi, kavi-sukanta, hemanta-mukhopadhyay, vip-bazar, ritwik-ghatak, barun-sengupta, beleghata |

### interchange (1)

| Subject | Detail |
|---|---|
| Kavi Subhash (blue KKVS) / Kavi Subhash (orange KKSO) | same name, different MRK codes, 119 m apart; no Interchange seeded: owner to decide |

<!-- generated:end -->
