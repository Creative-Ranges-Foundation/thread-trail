# VOICES · Woodend Memorial Trail

Collect stories for VOICES in two modes. Open `/voices/` on the site.

- **Play from anywhere** needs no GPS. Walk with the joystick or arrow keys. Journal → Go follows a route automatically. Tap a nearby person to ask a question, then collect their story. Open a memorial to read and collect its history.
- **Walk in Woodend** uses GPS. Routes to fictional characters lead to the nearest memorial area. Talk on screen from a safe spot. Never look for these characters in real life. The clock tower viewing points remain provisional and have not been checked on foot.
- One journal per browser and origin. The existing `voices-step1` key stores discovery IDs and dates. Totals derive from those entries. Each of 8 fictional conversations and 3 historical guide conversations gives 1 token and 10 knowledge. Each of 3 memorials gives 1 token and 50 knowledge. Maximum 14 tokens and 260 knowledge. Clearing site data removes progress.
- Characters, dialogue, outfits and virtual positions in `src/stories.ts` are illustrative fiction. Never treat them as contributed family testimony. The three guides describe real people in the third person. Each record distinguishes a mural, a tower transcription or a local service connection. Source links are provided in the saved journal. Only replace fiction with real testimony after permissions and editorial review. No recordings or uploads are made by the journal.
- The 75-second performance test does not collect stories. The menu shows results. Copy results excludes GPS coordinates. Exporting the walk path separately includes them.

## Build

`npm install`, then `npm run build` writes `app.js`. `npm test` checks coordinates, routes, discovery distances and GPS smoothing.

World data: `python3 tools/voices/fetch.py`, then `python3 tools/voices/build.py` from the top folder. Needs `pyarrow`, `shapely` and `numpy`.

`src/route.ts` holds the `RoutingProvider` contract. Routing runs on the phone; a MapQuest adapter would be a second provider.

Uses Three.js (MIT). Map data © OpenStreetMap contributors, Overture Maps Foundation, under the Open Database Licence.

