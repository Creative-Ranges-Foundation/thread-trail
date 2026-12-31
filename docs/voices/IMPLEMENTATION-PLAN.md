# Implementation plan

**Status, 1 January 2027:** Shaun asked to continue. The phase 0 prototype is built in `voices/`. Its phone tests, test walks and routing comparison are still to do, and phase 1 waits for them.

The current game (Thread Trail) stays live and playable throughout. VOICES is built in its own folder and replaces it only when phase 2 passes.

## 1. Decisions needed

| # | Decision | Recommendation | Needed by |
| --- | --- | --- | --- |
| 1 | MapQuest's role | Optional adapter. Default is on-phone routing from open data | Phase 0 |
| 2 | Landmark and trail for the proof of concept | Clock tower, with the three-stop verified trail in SPEC.md | Phase 0 |
| 3 | Levels, XP and medals from the concepts | **Settled 1 January 2027:** follow the written brief. Leave them out; reward stories found and trails completed | Done |
| 4 | Is this the same VOICES as the "Our Voices" show, and which logo and red apply? | One shared brand | Phase 1 |
| 5 | Commercial or non-commercial | Decide early. It changes which photos and services we may use | Phase 1 |
| 6 | Who draws the two characters | An artist from approved sheets; a simple stand-in for the proof of concept | Phase 1 |
| 7 | Who reviews history and local accuracy | A named person from the RSL or historical society | Phase 2 |
| 8 | What happens to the quilt and patches in the current game | Fold visits into the journal; keep saved progress | Phase 2 |

## 2. Phases

```mermaid
flowchart LR
  P0[0 Prove it on phones] --> P1[1 Woodend proof of concept]
  P1 --> P2[2 First public release]
  P2 --> P3[3 Second town and scale]
  P3 --> P4[4 Extensions]
```

### Phase 0: prove the risky parts

Work:
- Rough Three.js scene with real Woodend tiles, plain blocks and a capsule for the avatar.
- Run on one iPhone and one mid-range Android: 20 minutes walking, in the browser and from the home screen.
- The prototype went a little further than plain blocks, with roofs, trees and stand-in figures, so the speed test carries a realistic load.
- Collect GPS tracks for the simulator.
- Ten test walks comparing our routes, hosted Valhalla and, if approved, MapQuest.
- Send MapQuest the five questions in DATA-SOURCES.md.

Accept when:
- 30 fps is held for 95% of frames on both phones, with no crash in 20 minutes.
- Battery use is under 15% an hour.
- Location works in at least the normal browser on both phones, and home-screen behaviour is recorded.
- Routing results are written up for decision 1.

If frame rate or battery fails after one round of tuning, stop and choose between light mode only and a native engine.

### Phase 1: Woodend proof of concept

Depends on: phase 0, decisions 1, 2 and 4 to 6, and photos of the clock tower.

| Work package | Depends on |
| --- | --- |
| 1a Shared types, coordinates, simulator | Phase 0 |
| 1b Geo pipeline for Woodend | 1a |
| 1c World rendering and streaming | 1b |
| 1d Avatars and movement | 1a, decision 6 |
| 1e Three cameras | 1c, 1d |
| 1f Walking graph and route trail | 1b |
| 1g Clock tower model | Photos, rights check |
| 1h Discovery, story panel, journal | 1a |
| 1i Interface and tokens | Decision 4 |

Accept when each of the brief's nine points passes:

| Brief requirement | Test |
| --- | --- |
| Real street geometry | Ten named intersections within 3 m of the reference |
| Procedural 3D buildings | At least 95% of valid footprints within 400 m are drawn, with roofs |
| Recognisable hero landmark | Meets the accuracy standard. Four of five local people name it from a picture without help |
| Selectable animated avatar | Both characters idle, walk, run and discover, without visible foot sliding |
| GPS and simulated movement | A recorded track and a real walk both finish the trail; dropout behaviour matches SPEC.md section 7 |
| Real walking route in the scene | Route follows the network, ends at the viewing area, never enters the median, shows warnings |
| Three cameras | Switching keeps position, route and progress the same |
| Proximity discovery | Triggers once inside the distance, never outside it plus GPS allowance |
| Sample content panel | Every fact has a source; everything else is labelled as placeholder |

Also: budgets in ARCHITECTURE.md met, attribution visible, location absent from all network requests (checked by an automated test).

### Phase 2: first public release

Depends on: phase 1 accepted, decisions 7 and 8, legal checks.

- Terrain, level 2 curation of High Street, full journal, audio and film, home exploration, indoor activities.
- CMS with approval states and static export. Offline trails. Light mode. Accessibility audit.
- Import the 143 places in the current game at level 1, with generic markers.

Accept when: a walked safety check is recorded for every place shown as child safe; every story has rights and approval; WCAG 2.2 AA audit has no serious issues; saved progress from the current game carries over; privacy advice is received; a family test with at least five families finds no unresolved safety problem.

### Phase 3: second town and scale

- Build a second town that contrasts with Woodend, such as hilly Daylesford or Castlemaine.
- Record hours for every manual step. Turn the pipeline into a one-command job.
- Add PostGIS only if the file approach has become the slow part.

Accept when: a level 1 town goes from region box to review build with no code change, and the effort report supports a decision on wider rollout.

### Phase 4: extensions, each decided separately

Capacitor apps, AR at chosen memorials, school resources, other states, community submissions with moderation.

## 3. Critical path and early starts

Critical path: device test, geo pipeline, world rendering, cameras and route, field test.

These can start as soon as the set is approved because they wait on other people: clock tower photographs, MapQuest questions, character sheets, RSL access, legal advice, first family story and its consent.

## 4. What we need from Shaun for phase 1

1. Answers to decisions 1, 2 and 4 to 6.
2. Photos of the clock tower from the footpath on all sides, plus a base width if it can be measured safely.
3. Which phones are available for testing.
4. One real story with permission, or agreement to use a placeholder.

## 5. Quality

- Unit tests for coordinates, filtering, discovery distances and routing.
- Replay tests using recorded GPS tracks, including poor signal.
- Picture comparisons for fixed camera positions.
- Contract tests run against every routing provider.
- Real-phone session at the end of each phase. A desktop pass is never enough.

## 6. Running costs

| Item | Proof of concept | First release |
| --- | --- | --- |
| Hosting | Free on GitHub Pages | Low; depends on film traffic, to be priced in phase 2 |
| Map data and routing | None | None with on-phone routing; about $4.50 for each 1,000 MapQuest routes |
| CMS | None; files | Small server or existing service; Directus licence is free if eligible |
| People | Artist, local reviewer, field checks | The main cost. Measured in phases 1 and 3 |

Risks and responses are in ARCHITECTURE.md section 10.
