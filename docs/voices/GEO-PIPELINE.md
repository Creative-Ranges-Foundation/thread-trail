# Geographic pipeline

Turns open map data into world tiles. It runs on our side whenever data is refreshed, and phones download the result.

## 1. Stages

```mermaid
flowchart TD
  A[1 Fetch region] --> B[2 Clean and merge curation]
  B --> C[3 Project to local metres]
  C --> D[4 Classify: roads, buildings, land]
  D --> E[5 Dress: heights, roofs, styles, trees]
  D --> F[6 Walking network]
  E --> G[7 Cut into tiles]
  F --> G
  L[Landmarks and safe viewing areas] --> G
  G --> H[8 Checks and report]
  H --> I[9 Publish version]
```

| Brief step | Where |
| --- | --- |
| 1 Retrieve | Stage 1, plus tile streaming on the phone |
| 2 Convert coordinates | Stage 3 |
| 3 Roads, pavements, parks, buildings | Stage 4 |
| 4 Extrude buildings | Stage 5 for the data, phone for the mesh |
| 5 Styles and roofs | Stage 5 |
| 6 Trees and furniture | Stage 5 |
| 7 Landmarks | Landmark input |
| 8 Route as a trail | Section 7 |
| 9 Stream and unload | Section 8 |

## 2. What the data really holds: Woodend

Measured on Overture release 2026-12-16.0, for the box 144.517 to 144.541 east and 37.367 to 37.346 south (about 2.1 by 2.3 km).

| Item | Found | Consequence |
| --- | --- | --- |
| Buildings | 1,510, mostly machine-traced by Microsoft | Good outlines, little meaning |
| With a height | 397 (26%); 58 of 288 within 400 m of the tower | Height must be estimated |
| With a roof shape | 0 | Roofs are always our guess |
| With a use, such as shop or house | 33 (2%) | Style comes from zone and position |
| Road and path segments | 496 | Street pattern is sound |
| Footway, path or step segments | 37 | Most footpaths are missing |
| Mapped crossings | 23 | None within 100 m of the tower |
| Individual trees | None found; 6 tree rows | Trees are placed by rule |
| The clock tower as a building | Not present | Hero landmark is placed by us |

## 3. Coordinates

- Input is WGS 84 longitude and latitude. Each region has one origin. For Woodend that is the clock tower, -37.357017, 144.527454.
- Stage 3 converts to east-north-up metres through a standard library (pyproj), not a flat-earth shortcut. The phone converts GPS with the same origin and a matching function. A shared test file holds points both must agree on within 5 cm.
- Three.js axes: x east, y up, z south.
- Victorian government data uses the Australian datums GDA94 or GDA2020, which differ from each other by about 1.8 m. The importer must read and convert the datum explicitly.
- Tiles use the standard web grid at zoom 16. At Woodend's latitude a tile is about 486 m wide. The grid gives stable names across Australia. Contents are stored in metres from the tile's south-west corner, in 16-bit steps of 1 cm.

## 4. World tile contents

```ts
interface WorldTile {
  v: 1; key: `${16}/${number}/${number}`;
  origin: LngLat; base: number;                       // ground height at the corner
  roads: { cls: number; width: number; name?: number; line: Int16Array }[];
  areas: { cls: 'park'|'water'|'pitch'|'cemetery'|'paved'; ring: Int16Array }[];
  buildings: { id: number; ring: Int16Array; h: number; hSrc: 'data'|'curated'|'guess';
               roof: 'flat'|'gable'|'hip'|'parapet'; style: number; seed: number }[];
  props: { kind: number; at: Int16Array; yaw: Uint8Array; scale: Uint8Array }[];
  walk: { nodes: Int16Array; edges: Edge[] };
  terrain?: Uint16Array;                              // 33 by 33 grid, release 1
  names: string[]; sources: string[];
}
```

Proof of concept format is compressed JSON. Move to binary only if measured decode time or size needs it.

## 5. Rules for each layer

**Roads.** Width from data, otherwise by class: secondary 11 m, tertiary 9 m, residential 7 m, service 4 m, path 2 m. Intersections are merged into one surface. Where no footpath is mapped in a town area, a verge may be drawn for looks, but it is tagged `decorative` and routing ignores it.

**Buildings.** Repair the outline, drop anything under 8 m², keep the footprint exactly.

Height, first match wins:
1. Curated value.
2. Data value between 2.5 and 60 m.
3. Rule: shop on a main street 5.5 m, house 4.2 m, large shed 6 m, small outbuilding 2.6 m.

Roof, first match wins:
1. Curated.
2. Narrow frontage on a retail street: parapet.
3. Close to a rectangle and under 350 m²: gable or hip, picked by seed.
4. Otherwise flat or low skillion.

The seed is a hash of the building's stable id. A building looks the same on every phone and after every rebuild.

**Trees.** Tree rows and woods from data first. Then street trees at 9 to 14 m spacing by zone, kept clear of roads, crossings, buildings, landmarks and the line of sight from each viewing area.

**Land and water.** Smoothed outlines, stacked by a fixed order to stop flicker.

**Terrain.** The proof of concept uses flat ground. Sampled heights at its three stops run from about 560 to 563 m, so this is a fair simplification there. The avenue to the north is about 20 m higher, and hillier towns need real terrain. Release 1 uses the open Vicmap 10 m model.

## 6. Fidelity levels

| Level | Input | Effort |
| --- | --- | --- |
| 1 Procedural | Rules above | None for each town beyond a check |
| 2 Local | `curation/<town>.json`: building id, height, roof, façade type, colours, verandah, sign text, photo reference | A person, from photos taken with permission |
| 3 Hero | Approved GLB, position, bearing, removed building ids | Artist and local reviewer |

```json
{
  "town": "woodend",
  "buildings": [{ "id": "<overture id>", "h": 7.5, "roof": "parapet", "facade": "shop_verandah",
                  "wall": "#D9C7A3", "verified": { "by": "", "on": "", "photo": "" } }],
  "trees": [{ "species": "oak", "line": [[144.0, -37.0], [144.0, -37.0]], "spacing": 12 }],
  "blockedEdges": [], "viewingAreas": []
}
```

The sample values above show the format and do not describe a real building. Curation is keyed by the data source's building id, with the centre point as a fallback when ids change between releases. Unmatched entries fail the build.

## 7. Walking network and routes

1. Take roads and paths where walking is allowed. Exclude motorways, private access, and anything on `blockedEdges`.
2. Attach crossings. Mark each edge with footpath known or unknown, surface, steps, road class.
3. Cost is length times a factor: mapped footpath 1.0, quiet street 1.1, unknown footpath on a busy road 2.5, unmarked crossing of a busy road adds 80 m.
4. The phone finds the shortest cost path across loaded tiles, in a worker.
5. End at the viewing area, not at the memorial's own point.
6. Collect warnings from the edges used. A route with `busy_road` and `no_footpath_data` shows them before starting.

The line is drawn on the ground as a ribbon with chevrons every 6 m that move forward at 1.2 m/s. It is offset to the mapped side when a footpath exists. When it does not, the ribbon is drawn beside the road and labelled "Use the footpath where there is one", so it never suggests walking down the lane.

First test on the open data, straight between stops: 247 m from the RSL to the tower and 437 m from the tower to the Australia Remembers memorial. Nearly all of it runs along street centrelines, which shows why a walked check is required.

## 8. Streaming on the phone

- Want: tiles touching a circle around the player, with radius set by camera (350, 600 m, or the trail).
- Load nearest first and in the direction of travel, two at a time. Build geometry in a worker, then upload within 4 ms of frame time.
- Unload beyond the radius plus 250 m, so walking along an edge does not cause repeated loading.
- Keep the last 12 tiles on the phone. Trails can be saved ahead for poor signal.
- A failed tile leaves plain ground and a retry. Movement, places and discovery still work.

## 9. Checks before publishing

| Check | Pass |
| --- | --- |
| Position | 10 known intersections and all landmarks within 3 m of the reference |
| Shape | No building overlaps a road surface by more than 1 m after cleaning, or it is listed for review |
| Tile seams | No gaps over 5 cm |
| Routes | Every place reachable, or listed as unreachable |
| Viewing areas | None inside a road surface |
| Size | Within the budget in ARCHITECTURE.md |
| Change report | Buildings, roads and places added or lost since the last version |

## 10. New town procedure

1. Add the region box and origin. Run stages 1 to 9.
2. Review the report and the place list.
3. Walk the trail. Record viewing areas, blocked edges and the date.
4. Optionally add level 2 curation for the main street and one hero landmark.
5. Publish.

Steps 1 and 5 are automatic. Steps 2 to 4 need a person.
