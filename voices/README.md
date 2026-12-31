# VOICES: phone test (phase 0)

A rough 3D Woodend for testing speed, battery, location and routes on real phones. It is a trial and not the finished game. See `docs/voices/IMPLEMENTATION-PLAN.md`.

- Open `/voices/` on the site. "Practise" works anywhere, "Walk in Woodend" needs GPS, and the speed test takes 75 seconds.
- The menu button shows results. Nothing is sent anywhere. "Copy results" leaves out where the player went.
- Figures and memorial models are stand-ins. Viewing points for the clock tower are provisional and nobody has checked them on foot.

## Build

`npm install`, then `npm run build` writes `app.js`. `npm test` checks coordinates, routes, discovery distances and GPS smoothing.

World data: `python3 tools/voices/fetch.py`, then `python3 tools/voices/build.py` from the top folder. Needs `pyarrow`, `shapely` and `numpy`.

`src/route.ts` holds the `RoutingProvider` contract. Routing runs on the phone; a MapQuest adapter would be a second provider.

Uses Three.js (MIT). Map data © OpenStreetMap contributors, Overture Maps Foundation, under the Open Database Licence.
