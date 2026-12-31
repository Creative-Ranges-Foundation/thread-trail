# Thread Trail

A walking game for families. Players visit war memorials and honour rolls around Sunbury, the Macedon Ranges, Hepburn, Mitchell and Mount Alexander, stitch a cloth patch at each one and fill a quilt.

It is a plain static site: open `index.html` from any HTTPS host. There is no server and there are no accounts.

## Privacy

Location is only used while the page is open and is never stored or sent. Progress is kept in the browser's `localStorage`, and optional photos in its IndexedDB. The page loads nothing from other sites. Google Maps opens only if someone taps Directions.

## Files

- `game.js`, `game.css`, `index.html`: the game
- `sites.json`: places to visit. `questions.json`: bonus questions for indoor honour rolls
- `map/`: the base map, cut into 0.2 degree squares
- `lib/`: MapLibre GL JS and fonts

`voices/` is a separate 3D trial of the next version, with its own README. `docs/voices/` holds its design documents.

## Updating the data

1. Put the researched `sites.json` and `questions.json` in `research/` and run `python3 tools/sync_sites.py` from the top folder. It leaves out places with no coordinates and any not marked safe for children.
2. If places moved, rebuild the map. From `tools/`, with `../data` created, run `ext.py` and `bld.py` to download the map data, then `tiles.py`. This needs `pyarrow` and `shapely`.

## Credits

Map data © OpenStreetMap contributors and Overture Maps Foundation, available under the Open Database Licence. MapLibre GL JS is BSD-3-Clause (`lib/maplibre-LICENSE.txt`). Fraunces and Poppins are under the SIL Open Font Licence.
