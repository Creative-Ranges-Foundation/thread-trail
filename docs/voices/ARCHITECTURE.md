# Architecture

## 1. Shape of the system

Heavy work happens ahead of time. Phones download small finished files. There is no server in the play path.

```mermaid
flowchart LR
  subgraph Build["Build time, run by us"]
    OV[Overture and OpenStreetMap] --> PIPE[Geo pipeline]
    DEM[Terrain] --> PIPE
    CUR[Local curation files] --> PIPE
    CMS[(CMS: places, stories, trails)] --> EXP[Content export]
    GLB[3D asset workshop] --> OPT[Asset optimiser]
  end
  PIPE --> CDN[(Static hosting)]
  EXP --> CDN
  OPT --> CDN
  subgraph Phone["On the phone"]
    CDN --> WORLD[World streamer]
    GPS[GPS or simulator] --> PLAYER[Player state]
    WORLD --> SCENE[Three.js scene]
    PLAYER --> SCENE
    PLAYER --> DISC[Discovery engine]
    ROUTE[Routing port] --> SCENE
    DISC --> UI[React interface]
    SCENE --- UI
    DISC --> JOURNAL[(Journal, on phone)]
  end
  ROUTE -. optional, off by default .-> PROXY[Key-holding proxy] -.-> MQ[MapQuest]
```

## 2. Layers and what each may know

| Layer | Package | May depend on | Must not know about |
| --- | --- | --- | --- |
| Coordinates and shared types | `core` | nothing | everything else |
| Providers (routing, geocoding) | `providers` | `core` | rendering, interface |
| World data and streaming | `world` | `core` | provider names, interface |
| Rendering | `render` | `core`, `world` | GPS, provider names |
| Player position and animation state | `player` | `core` | rendering |
| Places, discovery, journal | `discovery` | `core`, `player` | rendering |
| Interface | `app` | all of the above through their public types | raw provider responses |

A lint rule enforces the imports. "MapQuest" may appear only inside `providers/mapquest`.

## 3. Technology choice

| Option | For | Against | Verdict |
| --- | --- | --- | --- |
| **Three.js, TypeScript, React interface** | Opens from a link or QR code at a memorial. Small download. Free licence. Full control of the look. Same code can be wrapped with Capacitor | We write streaming, camera and character control ourselves. Less battery control than native | **Recommended** |
| React Three Fiber for the scene | Pleasant for small scenes | Adds a layer to a scene that is mostly generated and updated each frame | Not for the world. Fine for a character picker |
| Babylon.js | Capable engine, more built in | Larger, no clear gain for this look | Second choice |
| MapLibre only | Already works in the current game. Very light | Limited to extruded blocks and custom layers; can't deliver the adventure view | Keep as the **light mode** for old phones |
| Unity | Best animation and native tools; strong if AR became central | Web builds are supported on mobile but start heavy. The good path is app stores, with an install before play. Content and interface work moves into Unity | Revisit only if AR or native-only becomes the goal |
| Cesium or Google 3D tiles | Real buildings | Photographic look works against the art direction; ongoing cost; provider lock-in | No |

This is a judgement from documented capabilities. Phase 0 tests it on real phones before we commit.

Other choices:

| Need | Choice | Reason |
| --- | --- | --- |
| Interface | React, plain CSS with tokens | Familiar, and the scene stays outside React |
| Build | Vite, TypeScript strict, Vitest, Playwright | Standard |
| Spatial processing | Python with pyarrow and shapely, files in Git or object storage | Already used by the current game |
| PostGIS | **Not at first** | Nothing queries live. Add it when several editors or regions make files awkward |
| CMS | Directus, exported to static JSON at publish | Suits editors. The game keeps working if the CMS is down |
| Hosting | GitHub Pages for the proof of concept; object storage with a CDN for release | Pages is free. World tiles and films will outgrow it |
| Native app | Capacitor, phase 4, only if tests show we need it | Home-screen location on iPhone has open bug reports |

## 4. Data models

```ts
type LngLat = [lng: number, lat: number];          // WGS 84
type Confidence = 'surveyed' | 'exact' | 'approximate';

interface Place {
  id: string;                    // stable, same ids as sites.json today
  name: string; town: string; region: string;
  kind: 'memorial' | 'clock_tower' | 'cross' | 'avenue' | 'honour_roll' | 'hall' | 'gate' | 'window' | 'park';
  at: LngLat; confidence: Confidence;
  indoor: boolean;
  triggerM?: number;             // overrides the default for its kind
  viewingAreas?: { at: LngLat; radiusM: number; note: string; checkedOn?: string }[];  // nearest one is used
  safety: { childSafe: boolean; notes: string[]; checkedOn?: string; checkedBy?: string };
  access: { stepFree: 'yes' | 'no' | 'unknown'; hours?: string };
  landmark?: { modelId: string; yawDeg: number; scale: 1; status: 'placeholder' | 'in_review' | 'approved' };
  storyIds: string[];
  sources: Source[];
}

interface Story {
  id: string; placeId: string; title: string; summary: string;
  status: 'placeholder' | 'draft' | 'approved';
  blocks: Block[];               // text, image, audio, film, timeline, letter, object, activity
  person?: { name: string; service?: string; living: boolean };
  advice?: ('names_or_images_of_deceased_first_nations_people' | 'distressing')[];
  rights: { holder: string; licence: string; consentRef?: string; credit: string };
  sources: Source[]; minutes: number;
}

interface Source { title: string; url?: string; retrieved: string }

interface Trail {
  id: string; name: string; stops: { placeId: string; order: number }[];
  geometry: LngLat[]; lengthM: number; minutes: number;
  walkedOn?: string; warnings: RouteWarning[];
}

interface JournalEntry {         // stays on the phone
  placeId: string; mode: 'visited' | 'home' | 'practice';
  at: string; storiesRead: string[]; activityDone?: boolean; photoKey?: string;
}
```

A build check rejects: an approved story without rights and at least one source, a `childSafe` place without a check date (release builds), and an approved landmark without its review record.

## 5. Provider contracts

```ts
interface RoutingProvider {
  readonly id: string;
  readonly policy: { sendsLocation: boolean; mayCache: boolean; attribution: string[] };
  walk(req: { from: LngLat; to: LngLat; via?: LngLat[]; stepFree?: boolean }, signal?: AbortSignal): Promise<WalkRoute>;
}
interface WalkRoute {
  geometry: LngLat[]; lengthM: number; seconds: number;
  steps: { text: string; at: LngLat; lengthM: number; turn: 'straight' | 'left' | 'right' | 'arrive' }[];
  warnings: RouteWarning[]; provider: string;
}
type RouteWarning = 'no_footpath_data' | 'unmarked_crossing' | 'busy_road' | 'steps' | 'unpaved' | 'ends_short_of_destination';

interface GeocodingProvider {
  search(q: string, opts: { country: 'AU'; near?: LngLat }): Promise<{ label: string; at: LngLat }[]>;
}
```

| Implementation | Role |
| --- | --- |
| `local-graph` | Default. Walking network shipped with the world tiles, shortest path on the phone. Sends nothing |
| `prebuilt-trail` | Curated trail lines that a person has checked |
| `mapquest` | Optional. Called through a proxy that holds the key. Off by default |
| `valhalla-hosted` | Alternative for areas we have not built |

All pass the same tests with the same recorded cases. Policy flags are enforced: `mayCache: false` responses are never written to storage, and `sendsLocation: true` providers cannot run until the player has agreed.

The player's place search needs no geocoder, because it searches our own places. Geocoding is an editor's tool.

**Static files**

| Path | Content |
| --- | --- |
| `/world/{version}/manifest.json` | Regions, origins, tile list, attribution |
| `/world/{version}/16/{x}/{y}.bin` | One world tile |
| `/content/{version}/places.json`, `/trails.json`, `/stories/{id}.json` | Published content |
| `/assets/{hash}.glb`, `.ktx2` | Models and textures |

**Optional proxy**, only if MapQuest is approved: `POST /v1/walk` with `{from, to, via}` returning `WalkRoute`. Coordinates are rounded to 4 decimal places (about 10 m), are not logged, and are rate limited. Errors are `400`, `429` and `502` with `{code, message}`. On any error the game falls back to `local-graph`.

## 6. Runtime

- **One scene, three camera rigs.** Each rig is a function from player state and gestures to a camera pose. Changing mode blends poses over 0.8 s, or cuts when reduced motion is on. The rig also sets detail level and draw distance.
- **Coordinates.** East-north-up metres from a regional origin. The scene is re-centred when the player is more than 1 km from the current render origin, to protect 32-bit precision. See GEO-PIPELINE.md section 3.
- **Frame loop.** Player at frame rate, streaming decisions at 2 Hz, discovery checks at 1 Hz, GPS as it arrives. Rendering drops to 30 fps when idle and stops when the page is hidden.
- **Workers.** Tile decoding, geometry building and pathfinding run off the main thread.
- **Light mode.** Chosen by the player, or offered after repeated slow frames: the current MapLibre view with the same places, routes and journal.

## 7. From GPS to avatar

1. Drop fixes older than 10 s, or implying more than 12 m/s when the reported error is under 30 m.
2. Smooth with a constant-velocity Kalman filter in local metres, weighted by reported error.
3. Stationary: speed under 0.4 m/s for 4 s, with movement inside the error radius. Hold position and play idle.
4. Heading: direction of travel above 0.8 m/s, compass when slower, if allowed. Interpolate on the shortest arc, limited to 180° per second.
5. The avatar chases the filtered point on a critically damped spring. Beyond 60 m it fades and reappears instead of sprinting.
6. Animation speed equals ground speed divided by the clip's natural speed. Walk below 2.2 m/s, run above it.
7. The avatar is never snapped to the route. Snapping would hide that the player is off it.

On iPhone the compass needs permission from a tap. If refused, use direction of travel.

The simulator emits the same fix type, including noise and dropouts, so desktop tests exercise this whole path.

## 8. Performance budgets

These are targets to test in phase 0 and not measurements. Reference phones: iPhone 12 or similar, and a mid-range Android from about 2022.

| Item | Budget |
| --- | --- |
| First load to a usable start screen, 4G | 3 s, 500 KB compressed |
| Start to walking in 3D | 8 s, 6 MB total |
| Each further world tile | 150 KB compressed |
| Frame rate | 30 fps minimum in adventure view, 60 on capable phones |
| Draw calls | 150 |
| Triangles in view | 300,000 |
| Hero landmark | 25,000 triangles near, 3,000 far, 1.5 MB |
| Avatar | 12,000 triangles, 1 MB including animations |
| GPU textures | 128 MB |
| Page memory | 350 MB |
| Battery | Under 15% per hour, screen on |

Density check: the Woodend centre has 288 buildings within 400 m of the tower, or about 135 for each world tile. A 3 by 3 block of tiles at that density is about 1,200 buildings. At 150 triangles each that is 180,000, so buildings must be merged per tile and simplified with distance.

## 9. Security and privacy

- No secrets in the client. The MapQuest key, if used, lives in the proxy.
- The journal and photos stay in browser storage. The player can export and erase them.
- A content security policy allows only our own hosts.
- Location is never put in a URL. "Directions" to an outside map opens only when tapped, and says that it leaves the game.
- CMS editors have named accounts. Consent records are never exported to the public files.

## 10. Risks

| Risk | Likelihood | Impact | Response |
| --- | --- | --- | --- |
| A child steps into traffic near a memorial | Low | Severe | Viewing areas, walked checks, no median routing, look-up reminders |
| Phones overheat or drain | Medium | High | Phase 0 device test is a stop or go gate; light mode; 30 fps cap |
| The town looks generic | High | High | Level 2 curation for main streets only; hero landmarks |
| Footpath data is incomplete | High | High | Warnings, walked trails, fixes sent to OpenStreetMap |
| MapQuest terms or Australian quality do not suit | Medium | Low with the adapter | Local graph is the default |
| iPhone home-screen app cannot get location | Medium | Medium | Test in phase 0; play in the browser; Capacitor if needed |
| Wrong or hurtful historical content | Medium | Severe | Sources, consent, approval states, takedown contact |
| Likeness, photo or model rights | Medium | High | Own photography, written permissions, rights fields |
| Privacy law | Medium | High | On-phone location, no accounts, legal advice before release |
| Too much hand work for each town | Medium | High | Measure hours for each town in phase 3 before promising scale |
| Similarity to another game | Low | High | Original characters, names, art and mechanics; legal review before release |
