# Lyzal Air Flight Sim: upgrade roadmap (TFS-style)

## Audit: what exists and stays
| Area | Where | Kept as-is |
|---|---|---|
| 8 true-scale aircraft with interiors, doors, liveries | `models/*.glb`, `livery/`, `index.html` (`loadPlane`, `applyLivery`) | yes |
| Velana (true scale) and Funadhoo airports | `models/Velana.glb`, `funadhoo.json`, `loadAirport`, `loadFunadhoo` | yes |
| Flight model: lift/drag/thrust, fly-by-wire style law, ground and water handling | `physics()` in `index.html`, fixed **1/120 s** step with accumulator and render interpolation | yes (finer than the brief's 1/60 s) |
| Autopilot (heading, altitude, speed, "fly to") | `physics()` AP block, `#ap` panel | yes, extended in Phase 2 |
| Walk, sit, climb, drive; explore mode | `walkStep`, `findActions`, `sit`, `driveStep` | yes |
| Engine sound (Web Audio, no files) | `engine_audio.js` | yes, extended in Phase 5 |
| Touch stick, throttle, buttons, cameras | `index.html` UI section | yes, restyled in Phase 5 |

## How the new systems plug in
| Module | File | Hooks into |
|---|---|---|
| WorldRenderer (Phase 1) | `fx.js` | `initFX(ctx)` after the world loads; `fx.update(dt)` each frame; menu sections Time / Clouds / Wind / Lights |
| PhysicsEngine (Phase 2) | `flight.js` | engine spool, wind and gusts, ground effect, ILS beams; called from `physics()` and the autopilot |
| CockpitSystem (Phase 3) | `cockpit.js` (planned) | canvas PFD/MFD textures on the existing cockpit screen meshes; raycast taps on cockpit controls |
| WalkAroundController (Phase 4) | existing walk code, extended | crouch, cargo, ground vehicles, failures |
| AudioEngine (Phase 5) | `engine_audio.js`, extended | Ng/Np layers, beta roar, callouts |
| HUDManager (Phase 5) | `hud.js` (planned) | tapes, drawers, Full/Minimal/Hidden |

## Phases
1. **Visuals (done):**
   - time of day with sun and moon, sky, stars, sun glare; presets and a slider;
   - cumulus decks with fly-through whiteout;
   - airport light glow, PAPI glide-slope lights with real red/white angle logic, animated windsocks driven by a wind setting;
   - aircraft nav, beacon, strobe and landing lights (one shared spotlight);
   - propeller blur discs; tyre smoke and float spray from a pooled particle system;
   - lit terminal windows at night; Funadhoo runway aiming points and touchdown-zone marks.
2. **Physics and autopilot (done):**
   - engine spool-up and spool-down (jets slower than turboprops) and reverse thrust that spools;
   - wind with gusts and shear: airspeed is separate from ground speed, crosswind drift, weathervaning on the ground;
   - ground effect in the flare; stall buffet (camera shake) and a wing drop when stalled;
   - autobrake OFF / LOW / MED / MAX;
   - autopilot modes HDG, NAV ("fly to"), ALT with selectable climb rate, SPD autothrottle, and APP with an ILS on every runway end.
     APP joins the centreline from anywhere, then catches the 3-degree glide slope and sets gear and flaps.
     It flares, retards to idle and touches down, then rolls out on the centreline with autobrake and reverse.
3. **Cockpit:**
   - live canvas PFD and MFD (moving map);
   - tappable cockpit switches and levers;
   - fixed cameras on the wing, prop, gear and tail; a flyby camera.
4. **Ground operations:**
   - crouch;
   - cargo pallets and weight & balance;
   - pushback tug, fuel truck and ground power unit;
   - failures, damage and reset.
5. **Sound and controls:**
   - turboprop sound layers;
   - GPWS callouts (Web Speech);
   - TFS-style translucent HUD with drawers;
   - gamepad support; tilt steering.

Every phase keeps the GitHub Pages build working on its own.
