## v7.0.0 — Phase 1: replaced flight handling and controls

The active flight integrator is now the supplied brief's arcade-realistic speed/lift/climb model, adapted in `handling.js` to LyzalAir's aircraft, wind, damage, ground contacts and existing autopilot. The older force-based integrator is no longer active. Fixed 60 Hz simulation, progressive throttle spool, airplane-specific speed envelopes, stall recovery, delayed flight path, load-limited climb, overspeed warnings and tail failure, and physically significant wing loss are all part of the new model. Clean-level game speed targets are design values rather than certified aircraft data.

Touch flight defaults to a floating left-thumb stick, with a fixed-stick option in Settings. Smooth and Gentle use curved inputs; Direct stays linear. Flight keyboard: arrows steer/pitch, A/D rudder, W/S throttle, F/V flaps, G gear, B brake, X spoilers, R reverse and C camera. Walking and driving retain WASD. Added direct spoiler button, fixed chase, orbit and belly cameras; settings pause the simulation. Open with `?debug=1` to reveal speed/height and component-break controls. Use the existing time-of-day buttons and performance monitor. Start-fire debugging is reserved for Phase 6.

Test: `node v70.test.mjs` exercises the actual integrator without rendering. ATR takeoff was 209 km/h, 22.5 s, 679 m; clean-level cruise 570 km/h; released bank below 1° after six seconds; stall/recovery and diving impact passed. Real browser and iPad hardware tests remain outstanding. Terrain, water, lighting, aircraft geometry, crash-system replacement, fire and sound are subsequent phases.

# Lyzal Air Flight Sim

A Maldives flight simulator for iPad and desktop browsers, starting at Velana International Airport, built to real scale.

**Play:** https://dzazlan.github.io/lyzalAir/

## What's in it
- Time of day (dawn to night, with stars and moon), clouds you can fly through, airport and runway lights, PAPI glide-slope lights, windsocks, plane navigation/beacon/strobe/landing lights, propeller blur, tyre smoke and float spray (MENU → Time of day, Clouds, Wind, Plane lights). See ROADMAP.md for the upgrade plan.
- Second airport: Sh. Funadhoo (VRCF), runway 01/19 (1,200 m), with its town, lagoon and reef. In the game it sits 20 km north-north-west of Velana (the real one is about 219 km away). Start there from the menu, or use AUTOPILOT → FLY TO FUNADHOO.
- Nine passenger aircraft: A330-200 and A320 park at Terminal 1 international jet gates; ATR 72-600, ATR 42-600, Dash 8-300, Dash 8-200, Dash 8 Air Ambulance, King Air 350 and DHC-6 Twin Otter remain at Terminal 2.
- Walk around and inside every plane, open every door, sit in any seat; sit in a pilot seat to fly.
- Touch flight controls, flaps, gear, brakes, reverse, autopilot (heading, altitude, speed).
- Chase, cockpit and tower cameras; a police car to drive (spinning, steering wheels, flashing light bar and a SIREN button).
- A car park north of stand T2-1 with 21 more vehicles at real length and width (cars, police cars, taxi, SUV, pickup, van, limousine, ambulance, monster truck, lorries, fire engine, bus): walk up to any of them and press DRIVE (gears: ▲/▼ or E/Q, reverse below 1st, AUTO for automatic; speedometer and engine sound); DOORS opens and shuts its doors. Police cars, the ambulance and the fire engine flash and have a siren.
- Engine sound made live with Web Audio (no sound files), with its own comfortable sound for each plane (see Engine sound below).
- Lyzal Air livery (MENU → "Plane paint" switches to plain white).
- Paint shop (MENU → Paint shop): pick a plane and paint it while the camera circles it. Colours for the body, belly, stripes, tail fin, tail stabiliser, wings and engines; a name and registration; a whole-side photo. The big editor (full screen, pinch to zoom) has a brush and rubber for either side or both, words in four styles drawn on top of the drawing, and pictures from the iPad with an optional background remover, placed as stickers or a tail logo. Every word and picture can be moved, resized, turned, kept to one side, brought to the front or deleted. Designs are saved on that iPad.

## International terminal (v6.0.0) and photo livery (v6.1.0)

- **Explore terminal** opens a two-level terminal with check-in downstairs and international boarding upstairs. Three stairways connect the concourse. Actual docking bridges connect to parked jet doors at six gates.
- Airbus A320/A330 and Boeing 787-9 visitors arrive, taxi to compatible vacant gates, stop, connect and depart. Since v6.2.1 the 737 is player-only. Approach a parked visiting aircraft to board it, fly it or repaint it. The original lightweight 737-800 and 787-9 include a simplified walkable cabin.
- **Paint shop → Import aircraft photo** fits the tail to the selected aircraft’s fin outline first, separately positions isolated tail logos, and applies both sides by default. Fuselage lettering and graphics are detected as coherent contrast regions and kept readable on the opposite side. Check both side previews; use **Mark missed lettering** to correct regions the automatic detector misses. A second side photo can replace the approximation when the airline uses different designs on each side. Save the design for future AI aircraft of the same model with **Use this livery for AI flights**. Processing is local; this is image-based alignment, not OCR or a reconstruction of hidden details.
- See [V6-RELEASE.md](V6-RELEASE.md) for details and validation limits.

## Fleet expansion (v6.2.0)
- **Manage fleet & liveries** opens the paint shop from the main menu. Choose an existing Airbus, Boeing or turboprop model and **Add aircraft**, or **Copy selected aircraft** to start with its paint. Each additional aircraft has an individual ID, livery, real parking stand and flight selection. The fleet and liveries restore locally after reload.
- Compatible free stands are reserved during creation, including AI arrival reservations. Remove an additional aircraft in the paint shop to release its stand. To protect device performance, extra fleet creation is limited to four on touch devices and eight on desktop, subject to available stands.
- Complete rudders and vertical fins now appear on both sides of the paint editor and photo-import alignment preview, including thin centerline control surfaces.

## Files
| Path | What |
|---|---|
| `index.html` | the game |
| `models/*.glb` | aircraft and airport (Draco-compressed glTF) |
| `livery/` | livery side-view textures and their placement boxes |
| `seats.json` | seat positions for each aircraft |
| `velana_layout.json` | runway, stands and buildings |
| `funadhoo.json` | Funadhoo island, lagoon, town, houses, palms and airport |
| `shore.json` | Velana shoreline and reef edge for the water |
| `engine_audio.js` | engine sounds: one profile per plane, mixing chain, loudness trims |
| `fx.js` | sky, time of day, clouds, lights, particles (Phase 1 visuals) |
| `TextureFactory.js` | procedural PBR textures (asphalt, concrete, grass, sand, rock, walls, corrugated metal, planks, paint, skid marks), projected in world space |
| `visuals.js` | applies the textures and PBR values to the airports and the fleet; skid marks; tower mast and obstruction light |
| `paint.js` | the paint shop: composes each plane's livery texture and saves designs (IndexedDB) |
| `models/Vehicles.glb` | the car park vehicles (built from a free low-poly vehicles pack: rescaled, doors cut and hinged, edges rounded, new wheels) |
| `fonts/` | Pacifico font for painted names |
| `flight.js` | engine spool, wind, ground effect, ILS approach beams (Phase 2) |
| `lib/`, `draco/` | three.js r170, three-mesh-bvh, Draco decoder |

## Testing on a computer
Run `python3 -m http.server 8765` in this folder and open http://localhost:8765.

## Credits
three.js (MIT), three-mesh-bvh (MIT), Draco decoder (Apache 2.0). Livery titles drawn with the Pacifico font (SIL Open Font License). The Dash 8 nose and cockpit glazing were measured from a downloaded low-poly Dash 8 Q400 model used only as a shape reference (none of its mesh is in this game).


## Missions

Press **Missions** on the start screen or in the menu. Jobs are grouped as Training, Passengers, Cargo, Medical, Rescue, Challenge (ring courses) and Time trial, plus a **Random job** button.

- Passengers board one by one and you can see them in their seats. Cargo and passengers add weight, so a full plane needs more runway.
- A yellow light beam marks where to go, the top bar shows the distance, and the map shows a marker.
- Stop at the destination to unload. Smooth landings earn up to 3 stars and bonus coins. Coins, stars and best times are saved on the iPad.
- Medical jobs have a time limit; rescue jobs ask you to land on the water beside a red boat (seaplane) or fly low over a marker.


## How the plane flies (hand flying)

Like Turboprop Flight Simulator: the stick moves the nose up or down, and when you let go the nose stays where it is.
The throttle decides whether you climb or come down. To land, point the nose about level, pull the throttle back to around 20%
(about 500 ft/min down), and just before the runway pull back gently to flare. Flaps and gear add drag to help slow down.
If you get too slow, the nose lowers by itself (unless you hold the stick fully back). Turns hold their height.


## New planes (built from scratch)

- **C-130J Hercules** (stand E-1): 4 engines, a rear ramp that lowers to the ground plus an upper cargo door, a crew door with steps,
  paratroop doors, troop seats along the walls, and cargo pallets that appear when a cargo job is loaded. Grey "Lyzal Cargo" paint.
- **C-295** (stand E-2): twin-engine military transport with its own ramp, troop seats and pallets. Military green paint.
- **Dornier 228 Coast Guard** (stand E-3): sea patrol plane with a belly radar, a camera turret under the nose, a wing searchlight
  and operator consoles. Coast guard paint.
- New missions: Heavy lift to Gan (C-130J), Supplies for the north (C-295), Coast guard patrol (Dornier 228).
- Paint shop presets: Cargo grey, Military, Coast guard.

## Cockpit windows

The Dash 8s, the air ambulance, the Twin Otter and the new planes use a shared window builder (`wintools.py` in the build folder):
each pane follows the curved skin, the glass is curved, and every pane has an even black frame, matching the ATR and Airbus.


## Traffic and polish

- **Traffic:** other planes land, take off and fly over near you (any plane from the fleet, on runways long enough for it), and boats
  (dhonis, speedboats, ferries, fishing boats) sail between the islands with wakes. MENU > Traffic: None / Some / Busy, plus separate AI planes and Boats on/off switches.
- **Cameras:** CAMERA cycles chase, cockpit, wing view, tail camera, fly-by (a camera beside the flight path) and control tower.
- **Rudder:** slide the Rudder bar under the joystick: on the ground it steers the nose wheel, in the air it turns the plane flat (wings stay level).
- **Cockpit switches:** the SWITCHES button opens a switch panel: engines (with a start-up), landing, nav, beacon and strobe lights,
  seatbelt sign (with a chime), parking brake and windscreen wipers.
- **Graphics:** MENU > Graphics: Low (fast), Medium, High (pretty) sets sharpness, shadows and how far island detail is drawn.


## Latest changes

- **Running:** walking up to about 2 m/s, running up to about 7.5 m/s (push the stick further).
- **Zoom:** pinch (or mouse wheel) to zoom while looking around in the cockpit, wing, tail, fly-by, tower, walking and driving views.
  In the chase view pinching still moves the camera closer or further. Zoom resets when you change camera.
- **Sea:** on Medium and High graphics the sea has smooth rolling swell and ripples, sun glints and sky reflections; Low keeps the
  lighter low-poly sea.
- **AI planes park:** after landing they leave the runway at the next exit, taxi along the taxiway and park at a free stand at
  Velana (or on the apron at other airports), then their engines spin down. International jets reserve compatible gates and turn around; traffic density depends on graphics and AI settings.


## Scenery (all procedural)

- **Ocean** (`seaMaterial` in index.html): colour from water depth (open ocean, atoll lagoon, island shelf, reef crest), a visible seabed
  with sand ripples, coral heads and seagrass, moving caustics, a reef drop-off, lacy shore foam, uneven waves and sun glints.
  Graphics: Low keeps the lighter low-poly sea.
- **Islands** (`islands.js`): one terrain mesh per island with a wobbly coastline, white beach down to wet sand, a gentle rise inland,
  forest floor with leaf litter, grass clearings and packed-sand village ground.
- **Vegetation** (`vegetation.js`): 8 coconut palm designs (curved ringed trunks, 14-20 arched fronds with leaflets, coconuts, dead fronds,
  leaning beach palms), 3 broadleaf trees with leafy canopies, coastal bushes, ferns and grass. Placed by density maps (forest, mixed,
  clearings, a beach fringe). Drawn with a fixed set of instanced meshes and 3 levels of detail; islands are planted only when you come
  near. Wind in the shader.
- **Airport**: mown grass with stripes and patches, building windows and floor bands, rooftop units, palms and trees on the landside,
  a perimeter fence. The other airport islands use the same plants.
- **Lighting**: thinner haze when looking down from high up, softer midday exposure, adaptive resolution when frames get slow.
- **Scenery test**: MENU > Scenery test jumps to Ground, Low, Medium, High, Cockpit, Outside and Airport views; Stats shows frames per
  second, draw calls, triangles and plants. Parked planes and vehicles more than a few km away are not drawn.

## Engine sound (comfortable to listen to)

Rule: realistic does not mean loud or shrill.

- Each plane has its own profile: A320 (smooth roar, soft fan hum), A330 (deeper, fuller), ATR 72/42, Dash 8 (all three), King Air, Twin Otter, C-130J (four engines), C-295 and Dornier 228. The older choices in the menu (Turboprop Hum, Turbine Whine, PT6 Growl, Jet Roar, Fan Buzz, Inside the Cabin, Soft & Cute) are retuned the same way.
- Layers: a mellow propeller or fan tone (harmonics fall away steeply), low rumble, airflow noise, and a quiet turbine layer. The turbine layer is a narrow band of filtered noise, not a bare sine whistle. It sits about 30 to 40 dB under the rest and follows engine RPM slowly.
- Mixing chain: −8 dB high shelf above 4.5 kHz, −5 dB dip at 3 kHz (where ears are most sensitive), 9 kHz low-pass, gentle compressor, peak limiter, then a loudness trim per profile. A soft limiter on the game's master output protects every sound.
- Pitch and level glide (about 0.7 s), so throttle changes never jump. Engines spool up at start and spool down slowly when switched off on the switch panel.
- Checked offline by rendering each profile through idle → full power → cruise → shutdown:

  | Check | Old sounds | New sounds |
  |---|---|---|
  | Loudest peak | −1 dBFS | −5 dBFS or lower |
  | Loudness at take-off power | 5 dB apart between sounds | all within 0.3 dB |
  | Strongest whistle tone | −8 to −14 dB under the total (4–6 kHz) | −33 to −52 dB under the total |

## v6.3.0 — Realism and Flight Lab

An original Lyzal Air upgrade focused on damage, exploration and controllable
test scenarios. The existing Maldives world, two-storey terminal, working
jet bridges, livery editor, owned fleet and international AI arrivals remain.
The automatic AI 737 is still disabled.

- **Deformation:** component-level progressive plastic bending of wings,
  gear, tail, engines, nose and fuselage before separation. Damage is calculated
  with existing impact loads, then quantized to a few visual deformation
  stages. Strong impacts can separate the nose/tail. Livery coordinates,
  undamaged meshes and AI templates are preserved; repair restores the original
  geometry. This is a mesh-deformation model coupled to rigid-body physics,
  not a full node-and-spring soft-body simulator.
- **Crash effects:** persistent pooled runway skid and belly-scrape decals,
  impact scorch patches and sustained damage smoke/flame particles. Marks
  persist during the session; Settings > Flight lab clears them. No terrain
  excavation or modeled injury/survival prediction.
- **Water and terrain:** a bounded camera-following wave mesh uses the same
  phase as float physics; wave lighting and landscape color variation are
  improved. Low/adaptive graphics can disable geometric wave displacement.
  The optional fictional highland training island has collision-enabled
  ridges, valleys, steep slopes and shoreline; it is not part of Maldives
  geography. Select it under Start from, or try the highland survey mission.
- **Flight Lab:** while stopped on dry ground, place another owned/parked
  aircraft or airport vehicle 100, 250 or 500 metres ahead. Aircraft/vehicle
  contacts use the existing swept collision and component damage system;
  vehicles receive a bounded shove. Return targets to parking, inspect
  component damage, jam/release the current gear position or simulate left
  engine damage. No live bird-flock physics yet.
- **Replay:** the last three minutes of the active flight are sampled at 10 Hz
  into a fixed-size ring. Settings > Flight lab > Replay last flight supports
  pause, scrubbing, four playback speeds, chase/side/fixed observer angles and
  detached-piece poses. Returning restores live flight state. It records the
  active aircraft's pose, gear time, detached assemblies and damage flags;
  earlier partial deformation is approximated using stored intact/current
  meshes, and the surrounding world and effects are not fully recorded.
- **Flight controls:** cold-and-dark ramp start, functional cockpit dome-light
  switch, pitch trim and speedbrake lift/drag effects, plus two new training
  missions. The wing, tail and fly-by cameras now keep the flight controls live.

Tests: run all `*.test.mjs` and `*.test.cjs` files with Node, including
`v63.test.mjs` and the actual GLB geometry checks in `fleet-geometry.test.mjs`.
Browser/iPad on-device performance and visual playtesting are separate from
these headless checks.

## v6.6.0 — Rigid-component crash dynamics

All live mesh-deformation code is removed, including plastic bending from v6.3, simulated dent meshes and bent propeller effects. Original geometry and paint remain unchanged. Aircraft damage is driven by contact loads: intact assemblies can separate as rigid objects; separated propellers, wings, engines, gear and tail inherit aircraft motion and settle against sampled surface contacts. Wing loss disables artificial roll leveling, and nose/tail/wing contacts can trigger uncontrolled wreck motion. Inverted fuselages have additional contact supports. Debris uses fixed steps, a bounded object count, and shared geometry. Replay and repair preserve the original parts.

This is an original lightweight game simulation, not a replication of another simulator. v6.5 and earlier descriptions below are historical. iPad hardware performance remains unverified.

## v6.5.0 — Contact-driven aircraft damage

This release replaces the experimental v6.4 crash systems with a lighter, original Lyzal Air contact simulation. Continuous mesh flex, procedural interior fragmentation, terrain excavation, spawned bird strikes, fuel-leak/fire simulation and artificial crash-test controls are removed. The earlier release descriptions below are historical.

Normal flight, wheel and float dynamics, component damage, breakaway assemblies, skids, damage inspection, replay, the custom fleet, liveries, airports and highland remain. Landings distinguish sink rate, pitch, upright attitude and ground speed; serious off-attitude impacts keep their momentum in the rigid-body wreck solver, rather than snapping upright. Retracted gear no longer acts as an invisible wreck support. Collision impulses add angular momentum at the contact point. The damage effects use bounded debris and smoke/spray pools.

The crash system is a simplified game model, not a reproduction of another simulator or certified flight dynamics. Use Settings > Flight history and aircraft condition to inspect damage, replay, clear marks or repair an undamaged-enough parked aircraft. The iPad 10th-generation performance target is unchanged; actual device testing is still required.

## v6.4.0 — Flexible airframes, wreck interiors and systems

Original enhancements to the Lyzal Air simulation, not assets from another game:

- **Continuous structural solver:** a mass-weighted beam cage spanning the fuselage,
  wings, engines, tail and landing gear solves damped spring constraints at 90 Hz.
  Loads create reversible deflection; highly strained damaged beams yield and can
  fracture. Active aircraft skinning interpolates adjacent node offsets and preserves
  original index buffers and livery attributes. Swept collision probes and the
  wreck's ground contact points also follow the cage. Permanent impact deformation
  and detachable assemblies remain coupled to the existing rigid-flight and wreck
  model. This is a coarse beam soft-body approximation, not a fully coupled
  high-resolution finite-element airframe/airflow solver. Flight Lab > Airframe flex
  disables continuous skinning on lower-powered devices; crash deformation remains.
- **Cabin and cockpit destruction:** actual modeled glTF seat rows, cabin liners,
  bins and cockpit surfaces buckle/shear in local impact zones. Severe damage can
  dislodge a bounded set of actual surface fragments. Repair restores intact
  geometry, including paint and interior. No injury simulation.
- **Excavations:** sufficiently severe dry ground impacts create persistent concave
  terrain geometry with a raised rim and texture variation. A material cut-out
  exposes the actual bowl; ground and walking contacts raycast its surface.
  Excavations are limited to five on compact devices or ten elsewhere and cannot
  overlap. Use Flight Lab > Clear ground damage to restore the terrain.
- **Bird encounters:** batched animated flocks use cohesion, separation and alignment.
  Swept relative-motion contacts test aircraft component bounds, then route strike
  damage into the existing physics. Spawn a flock during takeoff or flight in
  Flight Lab, or enable the optional low-altitude ambient encounters. Component
  bounds are a broad approximation rather than exact individual feathers.
- **Fuel:** two normalized game-scale tanks, throttle-dependent consumption,
  damage-dependent leakage, fire/heat state, fire damage, pooled mist and fire
  particles, ground stains, reduced feed and eventual starvation. Fuel quantity
  affects weight and thrust. Use Flight Lab to test a leak, inspect levels, or
  refuel and repair a stopped, usable aircraft. Rates are game abstractions.
- **Model and environment finish:** actual aircraft skin fasteners and drain
  details, material-specific cockpit/seat/metal/rubber close-up finishes, volcanic
  rock and vegetation texture detail on the highland island. The original
  procedural Boeing models have added gear oleos/hubs, cabin bins, seat headrests,
  armrests, ceiling lighting, cockpit displays, pilot seats and control details.
  This is a detail pass, not a replacement of all aircraft with new high-poly assets.
- Replay still records aircraft poses, detached parts, gear and damage flags;
  it does not resimulate all historical elastic shapes, tank particles or terrain
  changes. Actual iPad/WebGL visual performance requires on-device playtesting.

Run all Node `*.test.mjs` and `*.test.cjs` files for regression coverage.
`v64.test.mjs` also checks elastic recovery and beam fracture, isolated paint and
damage buffers, terrain shader/collision, swept bird encounters, independent
tanks and fire/empty-tank behavior. The A320 and ATR72 asset tests exercise actual
dynamic wing and interior geometry.
