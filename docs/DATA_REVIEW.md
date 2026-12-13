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

## Decisions (owner, 2026-12-11)

Applied by `scripts/generate-seed.ts --approved=2026-12-11`: rows where MRK and OSM agree are `verified = true`
(52/56 Stations, 50/53 Connections, 2/2 Interchanges, counts in the generated summary below); the rest stay
unverified and unroutable.

1. **Approval:** rows where MRK and OSM agree.
2. **Display names = MRK spellings:** Shobhabazar, Jai Hind Bimanbandar, Majherhat. OSM spellings and OSM codes
   (Shobhabazar Sutanuti, Jai Hind, KSBS, KJHB, Majerhat, …) are in `aliases`.
3. **Owner-confirmed:** Shobhabazar, Jai Hind Bimanbandar, Majherhat (and the Connections that depended on them) are
   `verified = true` with `source_url = owner-confirmed 2026-12-11`: MRK and OSM disagree only on spelling and code;
   location and Line order agree. Blue and Yellow are no longer split.
4. **Orange `KRWG`, `KBST`, `KBGA`:** OSM names (Ritwik Ghatak, Barun Sengupta, Beleghata), **unverified until an
   official source confirms them**.
5. **Kavi Subhash:** no Blue–Orange Interchange; Orange stays unlinked. Shahid Khudiram – Kavi Subhash (Blue) is
   `status = closed` (platforms closed since July 2025), unverified, unroutable. `closed` added to `data_status`
   inside migration `0001` (nothing migrated yet).
6. **Station codes:** MRK codes; OSM codes where they differ are aliases.
7. **Bengali names:** OSM only for Stations, **single source**, display only. Line Bengali names (নীল, সবুজ, বেগুনি,
   কমলা, হলুদ লাইন) were supplied by the owner: **single source, check against MRK**.
8. **Coordinates:** station node, or the only entrance; unchanged.

Still open: current MRK signage spelling of the three renamed stations; the three Orange names; Kavi Subhash (Blue)
unverified. Task 2 (Neon migrate) is run by the owner.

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

Sources: OSM snapshot 2026-12-10T21:05:22.409Z, MRK facts 2026-12-10, OSM Line geometry 2026-12-12T14:52:43.578Z. Approval: 2026-12-11.

| Table | Rows | Candidates (MRK and OSM agree; entrances: within 300 m of their Station) |
|---|---|---|
| lines | 5 | 5 |
| stations | 56 | 52 |
| station_lines | 58 | – |
| connections | 53 | 50 |
| interchanges | 2 | 2 |
| line_geometries | 5 | – |
| station_entrances | 203 | 203 |

## Conflicts and gaps (36)

### line (5)

| Subject | Detail |
|---|---|
| Blue Line | name_bn: single source (owner-supplied); check against MRK |
| Green Line | name_bn: single source (owner-supplied); check against MRK |
| Purple Line | name_bn: single source (owner-supplied); check against MRK |
| Yellow Line | name_bn: single source (owner-supplied); check against MRK |
| Orange Line | name_bn: single source (owner-supplied); check against MRK |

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

### name (5)

| Subject | Detail |
|---|---|
| Purple Line KMJH MAJHERHAT | MRK "MAJHERHAT", OSM "Majerhat" (https://www.openstreetmap.org/node/11699268226) |
| Orange Line KBST | MRK name missing; OSM "Barun Sengupta" |
| Orange Line KBGA | MRK name missing; OSM "Beleghata" |
| Sealdah name_bn | OSM "শিয়ালদহ মেট্রো স্টেশন" shown as "শিয়ালদহ" (suffix "মেট্রো স্টেশন" stripped; full name kept as alias) |
| Bengali names: single source | all name_bn come from OSM alone (MRK publishes none); display only, not cross-checked |

### entrance (2)

| Subject | Detail |
|---|---|
| OSM entrances | 6 not linked to a seeded station within 300 m; skipped: node/4069785195, node/5298778218, node/5298778488, node/13759097379, node/14383454008, node/14383454086 |
| OSM entrances | 4 joined to a station by distance (no stop_area): node/13748847573, node/13748847576, node/13748847577, node/13748847585 |

### coords (2)

| Subject | Detail |
|---|---|
| No OSM entrance | lat/lon = station node: kavi-subhash, howrah-maidan, dum-dum-cantonment, jessore-road, jai-hind-bimanbandar, kavi-subhash-orange |
| Several entrances, none marked main | lat/lon = station node: dakshineshwar, noapara, dum-dum, belgachia, shyambazar, shobhabazar, girish-park, mahatma-gandhi-road, central, chandni-chowk, esplanade, park-street, maidan, rabindra-sadan, netaji-bhavan, jatin-das-park, kalighat, rabindra-sarobar, mahanayak-uttam-kumar, netaji, masterda-surya-sen, gitanjali, kavi-nazrul, shahid-khudiram, salt-lake-sector-v, karunamoyee, central-park, city-centre, bengal-chemical, salt-lake-stadium, phoolbagan, mahakaran, joka, thakurpukur, sakher-bazar, behala-chowrasta, behala-bazar, taratala, majherhat, satyajit-ray, jyotirindra-nandi, kavi-sukanta, hemanta-mukhopadhyay, vip-bazar, ritwik-ghatak, barun-sengupta, beleghata |

### interchange (1)

| Subject | Detail |
|---|---|
| Kavi Subhash (blue KKVS) / Kavi Subhash (orange KKSO) | same name, different MRK codes, 119 m apart; no Interchange seeded: owner decision 2026-12-11: Orange stays unlinked (Blue platforms closed since July 2025) |

<!-- generated:end -->

<!-- landmarks:start (scripts/build-landmarks.ts; do not edit by hand) -->
## Landmarks (53), Bengali names

| Landmark | Category | name_bn | Source |
|---|---|---|---|
| Babu Ghat | transport_hub | TODO | TODO; no wikidata |
| Esplanade Bus Terminus | transport_hub | TODO | TODO; no wikidata |
| Howrah Junction | transport_hub | হাওড়া জংশন রেলওয়ে স্টেশন | wikidata Q986105 |
| Kolkata Railway Station (Chitpur) | transport_hub | কলকাতা রেলওয়ে স্টেশন | wikidata Q6427323 |
| Netaji Subhash Chandra Bose International Airport | transport_hub | নেতাজি সুভাষচন্দ্র বসু আন্তর্জাতিক বিমানবন্দর | osm name:bn |
| Santragachi Junction | transport_hub | সাঁতরাগাছি জংশন রেলওয়ে স্টেশন | wikidata Q7420706 |
| Sealdah | transport_hub | শিয়ালদহ | osm name:bn |
| Shalimar | transport_hub | শালিমার রেলওয়ে স্টেশন | wikidata Q7487222 |
| Calcutta Medical College & Hospital | hospital | মেডিকেল কলেজ ও হাসপাতাল, কলকাতা | wikidata Q3348933 |
| Chittaranjan National Cancer Institute Hospital | hospital | চিত্তরঞ্জন জাতীয় ক্যান্সার ইনস্টিটিউট | wikidata Q5102433 |
| Desun Hospital And Heart Research Institute | hospital | ডিসান হস্পিটাল ও হার্ট ইনস্টিটিউট | wikidata Q5265459 |
| Fortis Hospitals | hospital | ফোর্টিস হসপিটাল | wikidata Q52856537 |
| Manipal Hospitals - Mukundapur | hospital | TODO | TODO |
| MR Bangur Hospital | hospital | TODO | TODO |
| Nil Ratan Sircar Medical College and Hospital | hospital | নীলরতন সরকার মেডিকেল কলেজ ও হাসপাতাল | osm name:bn |
| Peerless Hospital and B.K.Roy Research Center | hospital | TODO | TODO |
| R.G. Kar Medical College & Hospital | hospital | রাধাগোবিন্দ কর মেডিক্যাল কলেজ ও হাসপাতাল | wikidata Q7152833 |
| Sambhunath Pandit Hospital | hospital | TODO | TODO |
| Asutosh College | college_university | আশুতোষ কলেজ | wikidata Q4811950 |
| Bethune College | college_university | বেথুন কলেজ | wikidata Q13059056 |
| IIM Calcutta | college_university | ইন্ডিয়ান ইনস্টিটিউট অফ ম্যানেজমেন্ট ক্যালকাটা | wikidata Q3150084 |
| Jadavpur University | college_university | যাদবপুর বিশ্ববিদ্যালয় | wikidata Q2579702 |
| Jogomaya Devi College | college_university | যোগমায়া দেবী কলেজ | wikidata Q6214685 |
| Maulana Abul Kalam Azad University of Technology | college_university | মৌলানা আবুল কালাম আজাদ প্রযুক্তি বিশ্ববিদ্যালয়, পশ্চিমবঙ্গ | wikidata Q3347298 |
| Rabindra Bharati University | college_university | রবীন্দ্রভারতী বিশ্ববিদ্যালয় | wikidata Q3350524 |
| Raja Peary Mohon College | college_university | রাজা প্যারীমোহন কলেজ | osm name:bn |
| Saint Xavier's College (Autonomous) | college_university | সেন্ট জেভিয়ার'স কলেজ | wikidata Q7592175 |
| Scottish Church College | college_university | স্কটিশ চার্চ কলেজ | wikidata Q849950 |
| Belur Math | tourist_sight | TODO | TODO; no wikidata |
| Birla Industrial & Technological Museum | tourist_sight | বিড়লা শিল্প ও কারিগরি সংগ্রহশালা | wikidata Q3532605 |
| Centre for International Modern Art | tourist_sight | সেন্টার অব ইন্টারন্যাশনাল মডার্ন আর্ট | wikidata Q107208118 |
| Dakshineswar Kali Hindu Temple | tourist_sight | দক্ষিণেশ্বর কালীবাড়ি | wikidata Q1157765 |
| Eco Park | tourist_sight | TODO | TODO; no wikidata |
| Howrah Bridge | tourist_sight | হাওড়া সেতু | osm name:bn |
| Indian Museum | tourist_sight | ভারতীয় জাদুঘর | osm name:bn |
| Job Charnock’s Mausoleum | tourist_sight | TODO | TODO |
| Jorasanko Thakur Bari | tourist_sight | জোড়াসাঁকো ঠাকুরবাড়ি | wikidata Q3347163 |
| Kalighat Kali Temple | tourist_sight | কালীঘাট মন্দির | wikidata Q535970 |
| Kolkata Police Museum | tourist_sight | কলকাতা পুলিশ যাদুঘর | wikidata Q68007872 |
| Marble Palace | tourist_sight | TODO | TODO; no wikidata |
| Netaji Bhavan | tourist_sight | নেতাজি ভবন | wikidata Q11325387 |
| Science City | tourist_sight | সায়েন্স সিটি | wikidata Q7433497 |
| Shaheed Minar | tourist_sight | শহীদ মিনার | osm name:bn |
| Victoria Memorial | tourist_sight | ভিক্টোরিয়া মেমোরিয়াল হল | wikidata Q1356352 |
| Burrabazar Wholesale Market | mall_market | TODO | TODO; no wikidata |
| City Centre 1, Salt Lake | mall_market | TODO | TODO; no wikidata |
| Gariahat Market | mall_market | TODO | TODO; no wikidata |
| Hatibagan | mall_market | TODO | TODO; no wikidata |
| Kolkata New market | mall_market | নিউ মার্কেট, কলকাতা | wikidata Q7010004 |
| Mani Square Mall | mall_market | TODO | TODO; no wikidata |
| Quest Mall | mall_market | TODO | TODO; no wikidata |
| South City Mall | mall_market | TODO | TODO |
| Saint Paul's Anglican Cathedral | tourist_sight | সেন্ট পলের অ্যাংলিকান ক্যাথিড্রাল | osm name:bn; no wikidata |
<!-- landmarks:end -->

## Track check (2026-12-13)

Blue Line between Shahid Khudiram and Kavi Subhash (closed, display only): the track is 1603 m against 958 m straight,
because it hooks about 300 m east and comes back north-west into the station. The basemap's railway (also OSM) makes
the same curve and the geometry lies on it, with no reversal or gap: real track, not trimmed.
