# Lyzal Air v9.1.1

Play: https://dzazlan.github.io/lyzalAir/

The main entry now launches the original Lyzal Air simulator, menus, touch controls, handling, fleet, missions, paint shop, vehicles and replay. Kandu's fixed-float aircraft and packed ocean/ground detail textures are adapted to the classic renderer; no second game loop or audio engine is loaded. The standalone combined Kandu build remains available at `kandu.html` for reference. The root URL opens the game directly; its support assets remain under `classic/`. Older classic bookmarks return to the main URL.

## Credits

The map, islands, sea, sky, graphics and seaplane are from **Kandu by apo**, used with apo's permission. They stay apo's work: please ask apo before reusing them.
The planes, liveries, flight handling, terminal, crashes, menus and missions are from Lyzal Air.
Data, models, fonts and sounds by others are listed in the game under Credits and in `data/credits.json`.


The original Kandu credits remain in `data/credits.json`.


## v9.2.0 graphics preview

https://dzazlan.github.io/lyzalAir/graphics-preview.html?v=9.2.0

Opt-in render-only Kandu integration with original classic menu, controls, simulator, planes, audio and Velana terminal. Uses real Kandu runway positions and distances, original Kandu streamed chart, ocean, sky and island scenery. Regional aprons and collision proxies are preliminary; country map uses real airport and dock markers, without the old compressed reef outlines. Tablet preview caps at 30 FPS and starts in tier 0. The stable root remains v9.1.1 until device validation. The preview uses its own local preferences namespace and falls back to the classic preferences when absent.
