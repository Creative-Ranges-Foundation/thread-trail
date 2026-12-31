# Data sources

Checked 1 January 2027 (Melbourne time). Prices are in US dollars and can change. "Not verified" means we looked and could not confirm it.

## 1. MapQuest

| Question | Finding | Status |
| --- | --- | --- |
| Walking routes | Directions API has a `pedestrian` route type. It avoids limited-access roads and ignores turn restrictions. Limit about 320 km | [Documented](https://developer.mapquest.com/documentation/directions-api/route/get/) |
| Route shape | `fullShape`, raw or compressed, with steps, distance and time | Documented, same page |
| Building, park or footpath geometry | No such product found on the pages we read | Must come from elsewhere |
| Pay as you go | $0.0045 per transaction, no monthly minimum | [Plans page](https://developer.mapquest.com/plans/) |
| Monthly plans | $119 for 30,000; $249 for 75,000; $499 for 200,000; $949 for 500,000 transactions | Plans page |
| Free credits | 50,000, one time only, shown as **expiring 1 January 2027** | Plans page. Assume no free tier |
| Storing geocodes | Not allowed on monthly plans; needs Enterprise | [FAQ](https://developer.mapquest.com/faq) |
| Storing or redrawing route shapes in our own 3D scene | **Not verified.** The FAQ's terms link leads to general website terms that do not mention the API | Ask MapQuest in writing |
| Attribution and logo rules | **Not verified** | Ask MapQuest |
| Walking quality and footpath coverage in regional Victoria | **Not verified.** Needs an account and side-by-side tests | Phase 0 |
| Satellite imagery reuse for tracing | **Not verified.** Assume not allowed | Ask MapQuest |

Example cost: 1,000 active players, 4 outings a month, 3 route requests each is 12,000 transactions, or about $54 a month pay as you go. Cost is not the obstacle. The obstacles are unread terms, unknown local quality, and sending children's location to a third party.

**Recommendation.** Use on-phone routing from open data as the default. Keep a MapQuest adapter ready behind the provider contract. Turn it on only if its answers are in writing, it beats our routes on ten Woodend test walks, and the player chooses it.

Questions for MapQuest:
1. May route geometry be drawn in a custom 3D scene without a MapQuest map?
2. May it be cached on a phone for a trail, and for how long?
3. What attribution is required, and where?
4. What is the source and age of pedestrian data for Victoria?
5. Is use by children allowed, and what request data is retained?

## 2. Map geometry

| Source | Use | Licence | Notes |
| --- | --- | --- | --- |
| [Overture Maps](https://docs.overturemaps.org/attribution) | Roads, buildings, land, water | ODbL for buildings, base, transportation and divisions. Places vary by source, mostly CDLA Permissive 2.0 | Primary source. Already used by the current game. Regular releases with stable ids |
| OpenStreetMap | Crossings, footpaths, fixes | ODbL | Reaches us through Overture. Corrections we make there help everyone |
| Microsoft building footprints | Most Woodend buildings | ODbL | Included in Overture. Machine-traced |

ODbL needs visible credit, and any adapted database we distribute must be offered under the same licence. Our world tiles are probably such a database, so we plan to publish them openly. Stories, models and artwork are kept in separate files so they are not mixed into that database. Confirm this reading with a lawyer before release.

Credit line: "© OpenStreetMap contributors, Overture Maps Foundation", with a full list one tap away.

## 3. Terrain

| Source | Resolution | Access |
| --- | --- | --- |
| [Vicmap Elevation 10 m](https://www.land.vic.gov.au/maps-and-spatial/spatial-data/vicmap-catalogue/vicmap-elevation) | 10 m | Open, Creative Commons. Exact version to be read from the download. **Recommended for Victoria** |
| [Vicmap 1 m](https://www.land.vic.gov.au/maps-and-spatial/spatial-data/vicmap-catalogue/vicmap-elevation/1m-dem) | 1 m | **Not open.** Licensed; covers about 60% of the state |
| [Geoscience Australia 5 m](https://data.gov.au/data/dataset/5afef0e3-2d0a-4f74-b336-0254179e628c) | 5 m | Partial coverage. Licence and Woodend coverage to be confirmed |
| AWS terrain tiles | About 10 m grid, coarser source | Public. Used only to sample the heights quoted in GEO-PIPELINE.md |

## 4. Other routing

| Option | Cost | Notes |
| --- | --- | --- |
| Our own walking graph | None per route | Sends nothing. Quality equals OpenStreetMap plus our checks |
| [Stadia Maps](https://stadiamaps.com/products/routing-navigation/), hosted Valhalla | 20 credits a route; $20 a month for 1,000,000 credits (about 50,000 routes). Free plan is non-commercial | Same open data. Good fallback for areas not yet built |
| Valhalla on our own server | Server cost | Only if national coverage is needed |
| openrouteservice | Free quota | Limits not checked in detail. Useful for tests |

## 5. Places and history

| Source | Use | Reuse |
| --- | --- | --- |
| [Places of Pride](https://placesofpride.awm.gov.au/terms), Australian War Memorial | Finding and checking memorials | Mostly **CC BY-NC 3.0 AU**: non-commercial only, with exclusions for logos and third-party material |
| [Monument Australia](https://monumentaustralia.org.au/) | Second source for place, date, designer | Terms not checked. Link and cite, do not copy |
| [Victorian Heritage Database](https://vhd-dr.heritage.vic.gov.au/places/125887) | Architecture and significance | Terms not checked. Cite |
| Families, RSL branches, historical societies | Stories, photos, recordings | Written permission for each item |

Verified record for the first landmark:

| Fact | Source |
| --- | --- |
| Woodend Memorial Clock Tower, High Street, -37.3570169, 144.5274535 | [Places of Pride 250261](https://placesofpride.awm.gov.au/memorials/250261) |
| Dedicated 3 March 1928; remembers the Boer War, First and Second World Wars | Places of Pride 250261 |
| Designed by Harold Trigg | Places of Pride. Monument Australia also names Douglas McCalman |
| Reinforced concrete, 60 feet, square plan, octagonal drum, dome | [Monument Australia](https://monumentaustralia.org.au/themes/conflict/ww1/display/34040-war-memorial-clock-tower) |
| In a road median; focus of local Anzac Day ceremonies | [Victorian Heritage Database](https://vhd-dr.heritage.vic.gov.au/places/125887) |

One conflict to resolve before publishing: Places of Pride gives 13 September 2015 as the dedication date of the Avenue of Honour, while our earlier research records an opening on 14 September 1918. The later date may be a rededication.

Place names are not unique. A register search for Woodend also returns a Woodend War Memorial in Queensland. All imports filter by state and distance.

## 6. Permissions and law

This is a list of things to check. It is not legal advice.

| Topic | Position |
| --- | --- |
| The word "Anzac" | [Protected](https://www.dva.gov.au/recognition/commemorations/protecting-word-anzac). Commercial or official use generally needs the Minister's permission. Keep it out of the product name, features and trail names. Ask DVA about factual use inside stories |
| Children's privacy | The [Children's Online Privacy Code](https://www.oaic.gov.au/privacy/privacy-guidance-for-organisations-and-government-agencies/childrens-online-privacy-code) was registered on 10 December 2026 and starts 12 months later. It expects high-privacy defaults, and for under-15s parental consent where consent is needed. Organisations under $3 million turnover are often outside the Privacy Act. Get advice on whether the Foundation is covered |
| Service badges and the Rising Sun | Treat as needing permission. Do not use in the interface |
| 3D models of memorials | Australian exceptions for photographing public sculpture and buildings may not extend to 3D copies. Check for any work whose designer died less than 70 years ago |
| Photographs of memorials | Take our own. People and number plates removed |
| Rolls of names | Facts can be stated, with care. Families may ask for corrections |

## 7. Software

| Item | Terms |
| --- | --- |
| Three.js, React, MapLibre, Capacitor | Open source, permissive |
| Directus 12 | Changed licence in 2026. [Free with a registration key](https://directus.com/resources/directus-v12-license-change) for organisations under $5 million revenue and 50 staff. Confirm the version and eligibility before installing |
| Unity | Free tier exists with revenue limits. Not priced because it is not recommended |
