# Lyzal Air v11.0.0

Play: https://dzazlan.github.io/lyzalAir/

Lyzal Air is a flight game for the iPad: menus, terminals, planes, cars, boats, kitesurfing, missions, paint shop and replay over a map of the whole Maldives.

- `index.html`: the game.
- `own/`: the world. `world.js` draws land, sea and sky (shared with the Kite game), `cells.js` the map in three rings, `places.js` villages, roads, jetties and water villas, `city.js` Malé, Hulhumalé, Hulhulé and the seaplane terminal, `looks.js` walls, thatch, planks, roads and runway paint, `bridges.js` the bridges of Malé, `grass.js` tufts of grass, `rain.js` rain and lightning, `lamps.js` street lamps, `sealife.js` animals and corals.
- `own/data/mv/`: the map, one file for each 41 km. `own/data/male/`: Malé and Velana. `own/data/home/`: Funadhoo and Farukolhu, drawn finer. `own/data/sea.json`: where seaplanes land and tie up.
- `classic/own-render.js` draws world and simulator in one picture; `classic/geography.js` and `classic/regional-seats.json` say where runways, aprons and terminals are.
- `classic/cabin-walk.js` + `cabin-paths.json`: where people can walk inside each aircraft. `classic/loading.js`: the loading line.
- `sw.js` keeps the big files on the device. After changing models, pictures, map or sounds run `node tools/stamp-cache.mjs`.
- On a tablet the game starts one step lighter by itself after the browser ran out of memory.

## Credits

Map data © OpenStreetMap contributors (ODbL). Contains modified Copernicus Sentinel data. The Twin Otters are based on the DHC-6 of FlightGear (GPL 2), changed with `tools/twin-otter/`. Everybody whose work is in the game is named in `data/credits.json`, shown in the menu under Updates, Credits.

## 11.0.0

- **The whole map is our own now**: every atoll, island and reef of the Maldives in the style of the Kite game, with about 94,000 houses, 12,000 roads and paths, 7,000 jetties, breakwaters and bridges where they really are.
- Malé, Hulhumalé, Vilimalé, Thilafushi and Velana built again, with our terminals and a new seaplane terminal.
- New Twin Otter, on wheels and on floats: `tools/twin-otter/` (`parts.py`, then `build.mjs` and `dock.mjs`).
- Seaplanes fly to 149 resorts and islands. Each has a landing lane and a wooden platform, found by `docks.py` from the depths of the map.
- Hulhumalé with its canal and arched bridges, the Hiyaa towers and all other towers in their real height; the Sinamalé Bridge as a girder bridge on V-shaped legs.
- Grass round every runway, as green as the satellite pictures show it, with tufts close by. No houses on or beside a runway.
- After an automatic landing the plane keeps to the middle of the runway while it brakes.
- The main menu has a new picture, and anyone can put in one of their own (Menu picture).
- Parked planes settle on their wheels when the ground near them has loaded.
- Old parts removed; pictures leave the memory once the graphics chip has them.
- New boats, sea animals, rain, lightning, street lamps and lit windows at night, new menu picture.
- A start at an island far away first loads that place, then the plane touches the ground.
- The download is about half as big: 40 MB of old pictures and scripts are gone.
