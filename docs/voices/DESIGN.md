# Design

The concept images set the mood: golden light, regional Australia, an anime-inspired young explorer, navy panels edged in gold. They are not maps. Where they disagree with the real town, the real town wins.

## 1. Feeling

Warm, curious, unhurried. The world invites you to look around. At a memorial the energy drops: the camera slows, ambient sound softens, and the interface steps back.

| Do | Avoid |
| --- | --- |
| Late-afternoon light, long soft shadows | Night combat mood, smoke, searchlights |
| Verandahs, corrugated iron, plane trees, eucalypts | Generic fantasy or European village |
| Poppies as a small accent near memorials | Fields of poppies as decoration everywhere |
| Parchment and photo corners for archival material | Camouflage, stencil type, crosshairs, ammunition motifs |
| Quiet glow when a story opens | Confetti, coin bursts, XP counters |

## 2. Tokens

The source of truth will be `tokens.json`, which generates CSS variables and shader constants.

### Colour

| Token | Value | Use |
| --- | --- | --- |
| `navy.900` | `#0F1C2B` | Panels at 88% opacity |
| `navy.700` | `#1E3348` | Raised surfaces, pressed states |
| `amber.500` | `#F5B02E` | Discovery markers, active tab, primary button fill |
| `amber.200` | `#FFDF94` | Glow, panel edge |
| `poppy.600` | `#C8232C` | Poppy, avatar jacket, sparing accents |
| `eucalypt.600` | `#5E7A5B` | Foliage, park labels |
| `olive.700` | `#4C5232` | Backpack, dark foliage |
| `sandstone.300` | `#DDBF92` | Paths, stone |
| `parchment.100` | `#F8EED8` | Story panels |
| `ink.900` | `#22201C` | Text on parchment |
| `cyan.400` | `#35C6F4` | Route trail |
| `white` | `#FFFFFF` | Text on navy |

Text pairs must reach 4.5:1. Allowed pairs: white on navy, amber.200 on navy, ink on parchment, ink on amber.500. Poppy is never the only sign of an error or a state.

The existing VOICES site uses canvas, olive and crimson thread. If this game belongs to that show, crimson and poppy should be reconciled into one red (decision 4).

### Type

| Role | Face | Size and line height |
| --- | --- | --- |
| Display, place names | Fraunces 600 | 28/32 |
| Heading | Fraunces 600 | 20/26 |
| Body | Poppins 400 | 16/24 |
| Label, tab | Poppins 600 | 13/16 |
| Archival quote | Fraunces italic | 18/28 |

Fraunces and Poppins (400 and 600) are already bundled with the current game. Fraunces italic would be added.

### Shape, space and motion

| Token | Value |
| --- | --- |
| Radius | 12 card, 20 panel, 999 pill |
| Panel edge | 1.5 px amber.200 at 60% |
| Space scale | 4, 8, 12, 16, 24, 32 |
| Touch target | 44 px minimum |
| Motion | 160 ms interface, 320 ms panel, 800 ms camera; ease-out |
| Reduced motion | Cuts in place of camera moves, static chevrons, no particles |

## 3. World look

- **Materials.** Flat colour with a soft two-step light ramp, a cool shadow tint and a thin warm rim. Textures come from one shared atlas. No photographic textures in the world.
- **Light.** One warm sun with one shadow map around the player, sky-tinted ambient light, distance haze that hides the edge of loaded tiles.
- **Colour by distance.** Near is saturated, far shifts toward blue-grey, so gold markers read clearly.
- **Outlines.** Avatar and hero landmarks only.
- **Seasons.** Deciduous street trees may follow the Australian season. Autumn red is a season and not the permanent look.

| Element | Woodend treatment |
| --- | --- |
| Main street | Verandahs over footpaths, parapets, warm brick and cream render |
| Houses | Weatherboard and brick, hip or gable roofs in iron red, grey and green |
| Trees | Oaks and other exotics on High Street; eucalypts at edges and on the skyline |
| Ground | Sandstone footpaths, grey-blue bitumen, olive verges |

## 4. Characters

Two original explorers, about 13 years old, shown from behind most of the time. Working names only until Shaun chooses.

- Proportions of about six heads tall. Simple readable shapes, expressive eyes, everyday clothing.
- Red hooded jacket, cargo trousers or shorts, olive backpack with the VOICES patch, optional cap with a poppy.
- Shared skeleton, so every animation and garment fits both.
- Skin tone, hair and clothing colours can be chosen freely on either character.
- No military uniform, rank, weapon or medal can be worn.
- Animations: idle with two variations, walk, run, turn, look up, discover (a quiet step forward, cap off), sit and read.

Designs must be original. Reference boards may include light and proportion studies, never another franchise's characters, badges or capture devices.

## 5. Icons

Two-pixel rounded line, cream on navy, filled gold when active. Place markers are a gold ring with a pictogram by memorial type: clock tower, obelisk, cross, avenue, honour roll, hall, gate, window. The marker pictogram must match the real memorial.

Avoid the Rising Sun badge, service emblems and medals as interface icons. They have owners and meanings (DATA-SOURCES.md section 6).

## 6. Interface

Five tabs, settling the different sets in the concepts:

| Tab | Holds |
| --- | --- |
| Explore | The 3D world and its three cameras |
| Trails | Curated trails and progress |
| Stories | Everything unlocked, plus stories open from home |
| Places | List and search; the accessible equivalent of the world |
| Journal | Places visited, people met, keepsake photos |

**Explore, adventure view**

```
┌──────────────────────────────┐
│ [menu]  VOICES       [camera]│
│ Woodend trail · 2 of 3       │
│            ◎ marker          │
│           /                  │
│        world                 │
│          ^^ chevrons         │
│         avatar               │
│ (map)  ┌───────────────────┐ │
│        │ ↱ High St   120 m │ │
│        └───────────────────┘ │
│ Explore Trails Stories Places Journal
└──────────────────────────────┘
```

- At most three panels are visible while walking. The concepts show up to seven, which would hide the street from someone walking on it.
- The minimap is off at first and can be turned on.
- The instruction panel uses short words and a large arrow so it can be read at a glance.
- Route colour is cyan for "the way" and gold for "the place".
- Attribution stays legible at the bottom of every map view. A MapQuest logo appears only if MapQuest is supplying what is on screen.

**Discovery**

1. Within range, the marker brightens and the phone gives one short vibration. The world stays walkable.
2. The player taps. The camera settles on the landmark. The prompt reads "Find a safe spot to stop."
3. A parchment panel rises with name, date and first story. Placeholder content carries a "Placeholder" ribbon.
4. Closing the panel adds a journal page. No points are shown.

**Copy.** Plain Australian English, short sentences. "Remembered here", never "defeated" or "collected soldiers". Do not call a person a token.

## 7. Cameras

| | Adventure | Exploration map | Route overview |
| --- | --- | --- | --- |
| Pitch | 18° down | 50° down | 65° down |
| Distance | 7 m behind, 3.2 m up | 90 to 250 m | Fits the trail |
| Field of view | 55° | 40° | 35° |
| Draw distance | 350 m | 600 m | Whole trail, simplified |
| Turn | Follows heading; swipe to look, eases back after 4 s | Free, with a north button | North up |
| Buildings | Fade when they block the avatar | Shown | Low blocks |
| Labels | Next street and destination | Streets and places | Stops and distance |

If a building or tree sits between camera and avatar, it fades to 25%. The camera never passes inside a building.

## 8. Sound

Birds, breeze and distant traffic by place. No battle sounds. Narration ducks everything else. Sound is off until the player starts it. An audio reminder never replaces listening for traffic: directions are not spoken by default.
