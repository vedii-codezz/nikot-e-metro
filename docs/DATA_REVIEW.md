# Data review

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
