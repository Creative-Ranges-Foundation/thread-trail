# Asset pipeline

## 1. What gets made, and how

| Asset | Method | Reused across towns |
| --- | --- | --- |
| Walls, roofs, verandahs, shopfronts | Generated in code from footprint and style | Yes |
| Trees, benches, fences, lamps, bins | Small modelled kit, instanced | Yes |
| Generic memorials: obelisk, cross, gate, avenue tree, honour roll, hall | Modelled kit, clearly generic | Yes |
| Avatars and clothing | Modelled and rigged by an artist | Yes |
| Hero landmarks | Modelled for one place, then reviewed | No |
| Interface art, marker icons, logo | Vector | Yes |

A place with no approved hero model uses the generic kit for its type, and its panel says "Model is a general shape". It must not look like a faithful copy.

## 2. Australian regional kit, first version

- **Façades (8):** shop with verandah, shop with parapet, two-storey hotel, brick civic, weatherboard house, brick house, shed, church.
- **Roof finishes (4):** corrugated iron in three colours, tile.
- **Trees (6):** oak, plane, elm, tall eucalypt, small eucalypt, conifer. Three sizes, two detail levels.
- **Street furniture (10):** bench, bin, post box, lamp, bollard, picket fence, wire fence, planter, flagpole, street sign.
- All share one 2048 px atlas and one material, so each type draws in one instanced call.

## 3. Hero landmarks

```mermaid
flowchart LR
  P[Photograph and measure] --> R[Rights check]
  R --> M[Model]
  M --> O[Optimise]
  O --> C[Compare with photos]
  C -- differences --> M
  C --> L[Local reviewer]
  L -- corrections --> M
  L --> S[Approved and placed]
```

### Choice of method

| Method | Good for | Limits | Use |
| --- | --- | --- | --- |
| Modelling by hand from photos and measurements | Clean architecture: towers, obelisks, gates, halls | Artist time | **Default** |
| Photogrammetry | Worn stone, sculpture, irregular shapes | Needs 80 to 200 overlapping photos, struggles with sky, glass and thin parts, needs rebuilding for mobile | Reference mesh for sculpture |
| Image-to-3D generation | Rough block-outs, generic props | Invents the unseen sides, garbles lettering, wrong proportions | Drafts only. Never published as a real memorial without full rebuild and review |

### Accuracy standard

- Overall height and width within 3%, or within 5% when only photos exist and the record says so.
- Every feature visible from the viewing area is present and in the right place.
- Lettering is either exact, checked letter by letter against a photo, or left as a plain plaque. It is never approximated.
- Names on a roll are not modelled. The panel shows the photo or transcription.

### Review record

```yaml
model: woodend-clock-tower
status: placeholder        # placeholder, in_review, approved
reference:                 # photos we took or have permission to use
  - {file: "", by: "", date: "", rights: ""}
dimensions: {height_m: 18.3, source: "Monument Australia, 60 ft"}
known_differences: []
reviewed_by: {name: "", role: "", date: ""}
```

### First landmark: Woodend Memorial Clock Tower

From the register entries and photographs we viewed:

- Square plan, tapering upward. Cream render over reinforced concrete.
- Moulded band above the base, with dark plaques on the lower wall.
- Dark opening behind each small curved balcony with a black iron railing, below the clock.
- White clock faces with dark numerals on the visible sides, under a cornice.
- Octagonal drum and small dark dome with a flagpole.
- Low hedge and garden bed around the base, inside a road median.

Still needed: photos of all four sides from the footpath, a measured base width, compass bearing of one face, and colours in daylight. Until then it is a placeholder. The photos on Places of Pride informed this description but are not free to ship in a commercial product (DATA-SOURCES.md section 6).

Build plan: about 6,000 triangles near and 800 far. Clock hands may show the real local time. That is a decoration and will be described that way.

## 4. Characters

1. Turnaround sheets for both characters, approved by Shaun before modelling.
2. One body rig with about 45 bones. Face expression by swapped eye and mouth textures, not a facial rig.
3. Clothing as separate meshes on the same skeleton. Hidden body parts are removed to avoid clipping.
4. Colour choices through masks in one texture.
5. Clips at 30 fps with root motion removed: idle A and B, walk, run, turn left and right, look up, discover, sit.
6. Each clip records its natural ground speed so feet do not slide.

For the proof of concept, a simple original character with idle, walk, run and discover is enough. It will be marked as a stand-in if final designs are not approved. Bought or generated characters need a licence check and an originality check.

## 5. Delivery format

| Step | Setting |
| --- | --- |
| Source | Blender file plus exported glTF, kept in asset storage and not in the website repository |
| Units | Metres, y up, origin at ground centre, front facing north before rotation |
| Mesh | Meshopt compression, 16-bit positions |
| Textures | KTX2; 1024 px for a hero, 512 px far |
| Detail levels | Near, far, and block for overview |
| Names | `<place-id>.<level>.<hash>.glb` |
| Checks | glTF validator, triangle and size budgets, scale test, rendered from four fixed angles for review |

## 6. Use of generative tools

Allowed: mood images, texture ideas, block-outs, generic props after clean-up. Record the tool, date and licence terms in the asset file.

Not allowed: faces or likenesses of real servicepeople, invented archival photographs, inscriptions, medals or insignia. Portraits in the concept images are illustrations and must not appear in the game as history.

## 7. Effort by town

| Level | Work for each town |
| --- | --- |
| 1 | Report review only |
| 2 | Photograph and enter about 20 to 40 main-street buildings |
| 3 | One hero landmark at a time |

Phase 1 records actual hours for the Woodend tower and phase 3 records them for a second town. Those numbers decide how far levels 2 and 3 can spread.
