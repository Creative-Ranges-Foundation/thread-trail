# VOICES: Discover Their Stories — specification

Status: draft for review, 1 January 2027. Nothing here has been built. Implementation starts only after Shaun approves this set.

| Document | Covers |
| --- | --- |
| SPEC.md (this file) | What the game does, rules, requirements, findings that change the brief |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Systems, data flow, data models, contracts, budgets, engine choice |
| [DESIGN.md](DESIGN.md) | Look, tokens, characters, interface, cameras |
| [GEO-PIPELINE.md](GEO-PIPELINE.md) | Turning map data into a 3D town |
| [ASSET-PIPELINE.md](ASSET-PIPELINE.md) | Procedural kit, characters, hero landmarks |
| [DATA-SOURCES.md](DATA-SOURCES.md) | Providers, cost, licences, attribution, unverified points |
| [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md) | Phases, acceptance criteria, risks, decisions needed |

## 1. Purpose

Players walk through their real town as a stylised 3D world, reach real memorials, and unlock the stories of the people remembered there. The long-term aim is a platform that can open a new Australian town without anyone building it by hand.

Primary audience: families with children of about 8 to 14, and school groups. Secondary: local history visitors, and people exploring from home.

## 2. Findings that change the brief

These came out of checking the brief and concept images against real data. Evidence is in DATA-SOURCES.md.

1. **Woodend's war memorial is a clock tower.** The concept images show a soldier statue and obelisks. The verified memorial is the Woodend Memorial Clock Tower in High Street: cream, square and tapered, with a small dome, about 18 m tall (60 ft), dedicated on 3 March 1928. This is the hero landmark for the proof of concept.
2. **The tower stands in a road median.** The nearest mapped pedestrian crossing is about 118 m away. The game must award the discovery from the footpath and must never draw a route onto the median.
3. **"Holgate Reserve Memorial" could not be found** in any source we checked. There is a Holgate Brewhouse near the tower. The Children's Park in the concepts is real. The mock trail (3 memorials, 2.8 km) is replaced by the verified trail in section 6.
4. **MapQuest supplies no world geometry.** It offers routing and geocoding. Streets, buildings and parks must come from elsewhere whatever we decide about MapQuest.
5. **Live MapQuest routing would send a child's location off the phone.** The current game promises that location stays on the phone. Walking directions can be worked out on the phone from open map data, at no cost per route. This set recommends that as the default, with MapQuest as an optional adapter. This is Shaun's decision (IMPLEMENTATION-PLAN.md, decision 1).
6. **Building detail is thin.** Of 1,510 mapped buildings in the Woodend test area, 26% have a height and none has a roof shape. Most of the town's character must come from our rules and local curation.
7. **The concept images show levels, XP and medals as collectibles.** The brief says not to treat honours as competitive scoring. Shaun confirmed on 1 January 2027 that gameplay and awards follow the written brief. So there is no XP, levels, leaderboards or collectable medals. Players are rewarded for stories found, places explored and trails completed, all recorded in the journal.

## 3. Principles

- The map provider supplies facts. The visual layer supplies the look. Neither knows about the other.
- Real positions are never altered for looks. Colour, roof detail, planting and lighting may be stylised.
- Free exploration always works. A route is an offer.
- A discovery is a moment of learning. It is never a contest.
- Nothing about a real person is invented. Unverified text is labelled as placeholder on screen.
- Location is processed on the phone by default.

## 4. Functional requirements

Priority: **P** proof of concept, **1** first public release, **L** later.

### World and movement
| ID | Requirement | Priority |
| --- | --- | --- |
| W1 | Build the scene from real streets, buildings, parks and water around the player | P |
| W2 | Load and unload surrounding tiles as the player moves | P |
| W3 | Move the avatar with GPS, using smoothing, heading interpolation, stationary detection and matched walking speed | P |
| W4 | Show position accuracy, and degrade gracefully when it is poor (section 7) | P |
| W5 | Simulated movement on desktop: keys, on-screen pad, click to walk, and playback of a recorded GPS track | P |
| W6 | Terrain height | 1 |
| W7 | Time-of-day lighting | L |

### Cameras
| ID | Requirement | Priority |
| --- | --- | --- |
| C1 | Adventure view: third person, behind and above the avatar | P |
| C2 | Exploration map: raised, angled view with places nearby | P |
| C3 | Route overview: whole trail, numbered stops, distance, progress | P |
| C4 | All three share one scene, one coordinate frame and one player state | P |
| C5 | Camera-based AR | L, never a dependency |

### Navigation
| ID | Requirement | Priority |
| --- | --- | --- |
| N1 | Walking route from the player to a chosen place, drawn in the 3D scene | P |
| N2 | Animated chevrons, destination marker, distance remaining | P |
| N3 | Turn-by-turn panel and optional minimap | P |
| N4 | Curated trails with several stops, in any order | P (one trail) |
| N5 | Warn when footpath, crossing or step-free information is missing | P |
| N6 | Reroute only after the player is clearly off the route (more than 30 m for 10 s) | 1 |

### Discovery and stories
| ID | Requirement | Priority |
| --- | --- | --- |
| D1 | Proximity discovery with a distance set per place | P |
| D2 | Story panel: text, images, sources; placeholder content visibly labelled | P |
| D3 | Audio narration with transcript; film with captions | 1 |
| D4 | Timelines, letters, digitised objects | 1 |
| D5 | Journal of places visited, stories read, trails finished | P (basic), 1 (full) |
| D6 | Optional indoor activity: find something on the honour roll | 1 |
| D7 | Keepsake photo stored only on the phone | 1 |
| D8 | Remote discovery: every story can be opened without travelling, and is recorded as "explored from home" | 1 |
| D9 | Recognition for learning and curiosity: a story found, a trail completed, an activity finished. Each adds a journal page. None is ranked, scored or compared with other players | P (stories, trail), 1 (activities) |

### Character
| ID | Requirement | Priority |
| --- | --- | --- |
| A1 | Two original characters, chosen at the start and changeable at any time | P |
| A2 | Idle, walk, run and discovery animations | P |
| A3 | Clothing colours, cap on or off, poppy or VOICES emblem | 1 |

## 5. Rules carried over from the current game

Shaun agreed these on 31 December 2026. They stay unless he changes them.

- Being close by GPS is enough. The radius is generous.
- Indoor honour rolls can be collected from the front door. The indoor activity is a bonus.
- A photo is a keepsake, never proof.

Starting distances, already in the current game:

| Place | Trigger distance |
| --- | --- |
| Outdoor memorial | 50 m |
| Indoor honour roll | 90 m |
| Avenue of honour | 120 m from the marked point |
| Location only approximate | add 80 m |
| Real walking | add the reported GPS error, up to 40 m |

Each place may override these. A place may also carry a **safe viewing area**: a point or shape on a footpath. If it exists, routes end there and the discovery prompt appears there.

## 6. Proof of concept: Woodend

Trail built only from places found in a public register or on Monument Australia:

| Stop | Position | Walk from previous stop | Evidence and caution |
| --- | --- | --- | --- |
| 1. Woodend War Memorial, RSL, 32 Anslow St | -37.356709, 144.525129 (approx.) | start | Monument Australia. Confirm public access with the RSL |
| 2. Woodend Memorial Clock Tower, High St | -37.357017, 144.527454 | about 250 m | Places of Pride 250261. In a median: view from the footpath |
| 3. Australia Remembers Memorial, High St | -37.353897, 144.529883 (approx.) | about 440 m | Monument Australia. Dedicated 15 August 1995 |

About 690 m in total. Distances were computed on the open street network, so they are estimates and do not prove that a footpath exists. The Avenue of Honour is about 900 m further north on a busy road. It is left out until someone has walked it.

The proof of concept must show all nine items in section 11 of the brief. Each maps to a test in IMPLEMENTATION-PLAN.md, phase 1.

Placeholder content rule: the clock tower panel may state only facts recorded in the content entry with a source. Anything else reads "Placeholder: story to be supplied".

## 7. Behaviour when GPS is poor

| Reported error | Behaviour |
| --- | --- |
| Up to 20 m | Normal |
| 20 to 50 m | Accuracy ring shown, avatar movement damped more strongly |
| Over 50 m for 10 s | Chevrons pause; message "Your phone is finding you"; map stays usable |
| No fix for 30 s, or permission refused | Offer practice mode and home exploration, with steps to turn location on |

## 8. Non-functional requirements

- **Privacy.** No account. Location is not stored or sent by default. No third-party analytics or advertising. Any feature that sends location off the phone needs a separate, off-by-default choice. The Children's Online Privacy Code was registered on 10 December 2026 and applies from December 2027. Whether it binds the Foundation needs advice, and we design to its high-privacy defaults regardless.
- **Safety.** Look-up reminder at the start. No reward for speed. Prompts pause above 15 km/h. No route across a road without a mapped crossing unless the warning in N5 is shown. No prompts at places marked unsafe for children.
- **Accessibility.** WCAG 2.2 AA for the interface. The 3D scene has an equivalent list view: places, distance, direction, open story. Reduced motion, screen reader labels, captions, transcripts, 44 px touch targets.
- **Performance.** Budgets are in ARCHITECTURE.md section 8.
- **Offline.** The interface, the current trail's tiles and its text work without signal after first load.
- **Respect.** Cultural advice for Aboriginal and Torres Strait Islander names and images. Content that may distress is flagged before it opens. No combat mechanics.

## 9. What scales and what does not

| Automatic for any Australian location | Needs people |
| --- | --- |
| Streets, rail, parks, water | Confirming that places exist, are open and are safe |
| Building footprints, extruded, with guessed height and roof | Hero landmark models, checked against photos |
| Trees placed by rule and land cover | Correct main-street buildings (level 2) |
| Walking routes, with data-quality warnings | Safe viewing areas and a walked check of each trail |
| Places drawn as a generic marker by memorial type | Stories, permissions, family consent, audio |
| Terrain, lighting, markers, chevrons | Local species and colour choices for a new region |

Opening a town at level 1 requires a verified place list and a walked safety check. Everything visual at that level is automatic.

## 10. Out of scope for the first release

AR, multiplayer, chat, user-uploaded content, leaderboards, in-app purchases, indoor positioning, and any photo recognition.

## 11. Where the brief is answered

| Brief section | Answered in |
| --- | --- |
| 1 Core principle | ARCHITECTURE 1, 2 |
| 2 Geographic engine | DATA-SOURCES; ARCHITECTURE 5 |
| 3 Pipeline | GEO-PIPELINE |
| 4 Fidelity levels | GEO-PIPELINE 6; ASSET-PIPELINE |
| 5 Visual identity | DESIGN |
| 6 Cameras | DESIGN 7; ARCHITECTURE 6 |
| 7 Character | DESIGN 4; ASSET-PIPELINE 4; ARCHITECTURE 7 |
| 8 Navigation | SPEC 4; DESIGN 6; GEO-PIPELINE 7 |
| 9 Discovery | SPEC 4 and 5; ARCHITECTURE 4 |
| 10 Technical architecture | ARCHITECTURE 3 |
| 11 Proof of concept | SPEC 6; IMPLEMENTATION-PLAN phase 1 |
| 12 Deliverables | This set |
