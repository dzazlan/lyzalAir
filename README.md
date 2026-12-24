# Lyzal Air v9.5.0

Play: https://dzazlan.github.io/lyzalAir/

Lyzal Air's own simulator (menus, terminal, planes, controls, handling, missions, paint shop, vehicles, crashes and replay) flying over Kandu's world: the real satellite map of the Maldives, islands, reefs, sea, sky, light and the floatplane.

- `index.html`: the game. `lite.html`: the lighter version without Kandu's world (v9.1.1), for older tablets.
- `kandu.html`: Kandu's own game with Lyzal Air parts, kept for reference.
- `classic/kandu-render.js` draws the world and the simulator in one picture; `classic/kandu-light.js` gives the planes and terminal the world's sun, sky, haze and shadows; `classic/regional-seats.json` says where the island terminals stand, clear of the real houses.
- `classic/cabin-walk.js` + `cabin-paths.json`: where people can walk inside each aircraft. `classic/loading.js`: the loading line. `glsl/puffs.js` + `assets/sky/puffs.webp`: the light sky's clouds.
- `sw.js` keeps the big files on the device. After changing models, pictures, map or sounds run `node tools/stamp-cache.mjs`.
- On a tablet the game starts one step lighter by itself after the browser ran out of memory.

## Credits

The map, islands, sea, sky, graphics and seaplane are from **Kandu by apo**, used with apo's permission. They stay apo's work: please ask apo before reusing them.
The planes, liveries, flight handling, terminal, crashes, menus and missions are from Lyzal Air.
Data, models, fonts and sounds by others are listed in the game under Credits and in `data/credits.json`.


The original Kandu credits remain in `data/credits.json`.
