# Lyzal Air v11.1.0

Play: https://dzazlan.github.io/lyzalAir/

Lyzal Air's own simulator (menus, terminal, planes, controls, handling, missions, paint shop, vehicles, crashes and replay) flying over Kandu's world: the real satellite map of the Maldives, islands, reefs, sea, sky, light and the floatplane.

- `index.html`: the game. `lite.html`: the lighter version without Kandu's world (v9.1.1), for older tablets.
- `classic/kandu-weather-preview-render.js` draws the world and the simulator in one picture; `classic/kandu-light.js` gives the planes and terminal the world's sun, sky, haze and shadows; `classic/regional-seats.json` says where the island terminals stand, clear of the real houses.
- `classic/cabin-walk.js` + `cabin-paths.json`: where people can walk inside each aircraft. `classic/loading.js`: the loading line. `glsl/puffs.js` + `assets/sky/puffs.webp`: the light sky's clouds.
- `sw.js` keeps the big files on the device. After changing models, pictures, map or sounds run `node tools/stamp-cache.mjs`.
- On a tablet the game starts one step lighter by itself after the browser ran out of memory.

## Credits

The map, islands, sea, sky, graphics and seaplane are from **Kandu by apo**.
The planes, liveries, flight handling, terminal, crashes, menus and missions are from Lyzal Air.
Data, models, fonts and sounds by others are listed in the game under Credits and in `data/credits.json`.


The original Kandu credits remain in `data/credits.json`.

## Maldives Of Airports (MOA)

Play: https://dzazlan.github.io/lyzalAir/moa/

An airport game in the folder `moa/`, in the same world and with the same aircraft: all eight airports open from the start, real airline names and flight numbers as text, and mini games for landing, parking and washing. It uses the simulator's files and changes none of them. `tools/stamp-cache.mjs` leaves `moa/` out, so the simulator's offline download stays as it was.

- `moa/data.js`, `moa/airlines.js`: rules, prices, airlines and flights. `moa/game.js`: the game without graphics. `moa/ui.js`, `menu.js`, `settings-ui.js`, `mini.js`, `extras.js`: screens, mini games, radar and album.
- Not connected with any airline. The paint is this game's own, in each airline's colours, without logos or lettering.

## 9.6.0

- Cars drive in Malé, Hulhumalé, over the bridge and on the islands (`classic/drive-world.js`: ground, walls and trunks of the drawn world). Start menu: "By car".
- Lyzal Air crew vans on the apron (`classic/models/CrewVan.glb`, made by `tools/build-crew-van.py` from the Hiace model supplied by the owner; author not named in that file).
- Wheels stand on the drawn runway (it is 24 cm higher than the simulator's old ground).
- The autopilot flies to an airport and lands there (`classic/autoland.js`, test `classic/autoland.test.mjs`); fast forward 4×, 8×, 16×.
- Lights are placed on each model's own surface (`classic/plane-lights.js`); flaps and other surfaces turn about their own hinge line.

## 9.6.1

- Cars have the same controls as the planes: a lever that sets the speed and stays, BRAKE, REVERSE; the stick only steers.

## 9.7.0

- Offline play: "Download for offline" keeps one complete version on the device (`classic/offline.js`, `sw.js`, `offline.json`). Updates fetch only changed files and start with the next opening.
- **Run `node tools/stamp-cache.mjs` after any change, right before publishing**; `classic/offline.test.mjs` checks it.
- Fonts (Barlow, OFL) are served from `classic/fonts`.

## 9.7.1

- Memory on tablets (`lean.js`): pictures and shapes leave the memory once the graphics card has them, map tiles are unpacked one at a time, a few planes are loaded at first and the rest when chosen, the unpacker is closed after loading. Measured: about 1000 MB before, 600 to 790 MB now over a long session.
- Seaplanes start on the water at the dock (the hidden old apron lay over the lagoon) and no longer inside the parked Kandu.
- The hangar shows whole planes again.

## 9.9.0

- Paint shop: the Kandu seaplane and the crew vans (one paint for all vans) can be painted, written on and given pictures like every other plane (`classic/extra-paint.js`). Their own seams and shading show through. Without a design they look as before. Next to a van: "Paint the crew vans".
- Extra Kandu seaplanes can be added to the fleet; they tie up in the seaplane lagoon (`mooring` in `index.html`).
- Memory: the canvases behind the airport ground and wall textures, and the scratch pictures of the paint shop, are freed once they are not needed.

## 9.8.0

- Boats: any dhoni, speedboat, ferry, safari, fishing or cargo boat at a pier can be driven (`classic/boats.js`), with the controls of the cars. Start menu: "By boat".
- Swimming, wading, climbing up piers and boats (`swimStep` in `index.html`).

## 10.0.4

- Promoted the approved aircraft and daylight graphics preview to the main entry point.
- Daylight exposure is limited by the sunlight reference; adjustable daylight brightness, clearer colours, no bloom or motion blur.
- Mass-sensitive rigid aircraft collisions, independent AI and parked-aircraft damage, fire, in-flight cabin walking and seat/door interaction with autopilot.
- Guided aircraft aisles and progressive speed-sensitive car steering.
- Main saves, offline download, update button, and lighter-version fallback retained.

## 10.1.1

- Promoted the approved weather and fleet preview to the main game.
- Tropical rain, thunderstorms, optional fictional snow, procedural wet pavement and puddles; no additional reflection render targets, meshes or textures.
- Weather changes tyre grip and braking. Fleet map shows parked, flying, wrecked and last-known aircraft locations without loading extra aircraft models.
- Existing saves, daylight settings, aircraft controls, crash physics and offline support retained.

## 10.2.0

- Boeing 737 MAX 10 (`B737-10`): 43.6 m, 182 seats, stand T1-4. Its outside is rebuilt in Blender from the shape of the free model "Boeing 737 Max 10 Domestic Airlines", made as long as the real MAX 10; its cabin, cockpit, galleys and lavatories are the A320's. All ten cabin doors and exits and both cargo doors open. Built by `tools/build-737-max.py` (reads the model's points from `tools/extract-737.py`, and the A320 model without compression).

## 10.3.0

- Ground vehicles in Lyzal Air colours that can all be driven (`classic/models/GroundCrew.glb`, made by `tools/build-ground-crew.py`; `classic/ground-crew.js`): fuel trucks, cargo loaders with a deck that goes up, and pushback tugs that hook on to the nose wheel of any wheeled plane and push or pull it. Start menu: "By pushback tug", "By fuel truck", "By cargo loader".
- The parked scenery vehicles at Velana, which could not be driven, are gone; a few cars of the game's own stand in the car park. Traffic on the bridge and the city streets stays.

## 10.4.0

- Fuel (`classic/fuel.js`): each plane keeps its own level. A full tank lasts about 4 hours at cruise and over 2 at full power; new flights start with at least half. The fuel truck fills a plane in up to 25 seconds through a hose; seaplanes refuel on the water. A fuel truck comes along to the island airports.
- Settings: "Never run out of fuel" (on at first): the gauge stops at 10 % and the engines keep going. Off: warnings at 20 and 10 %, then a glide.

## 10.5.0

- **Airbus A400M**: modelled in Blender from the real aircraft's published dimensions (`tools/build-a400m.py`, shared parts in `tools/airkit.py`). Rear ramp and upper door, side doors, walk-in hold with seats, rollers, ladder and pallets; eight-blade propellers that turn opposite ways on each wing. 210 KB, loaded only when chosen; not used by computer traffic, so it takes no extra memory otherwise.
- Cockpit view of the C-130J, C-295 and Dornier 228: the camera sat behind the pilot's seat back; it now looks out of the windscreen.

## 10.6.0

- **New sounds, all worked out in code** (`classic/flight-sounds.js`, no recordings): tyre chirps for each wheel and the thump of the legs (harder landing, louder), rumble of the runway, splash and spray on the water, thunder that follows each flash (about 3 s for every kilometre), and cockpit warnings: stick shaker or stall horn, overspeed clacker, gear horn, flap/gear speed bells, a bell at 20 % and 10 % fuel, falling notes when the autopilot lets go. Settings: "Cockpit warning sounds".
- Propellers: the tone is built on the turning speed with uneven blades, and the rush of air beats with every blade.
- Each sound is made when it is first heard (mono, 22 kHz, at most 2.5 MB in all); the shared noise loop is 1.4 MB smaller than before.

## 10.7.0

- **Tiltrotor** in the style of the V-22 (`tools/build-tiltrotor.py`, 135 KB): engines on the wing tips that lean from rotors up to rotors forward, twin fins, rear ramp, walk-in cabin and cockpit.
- Its own flight model (`classic/tilt.js`, test `classic/tilt.test.mjs`): hovering, changing over, and landing on a spot; as a plane it uses the usual model. Lever in the middle keeps the height; let go of the stick and it stops. Buttons PLANE / HOVER. It tilts its rotors up by itself when it gets too slow or comes in to land, comes down gently with the engines off, and does not sink into the sea. The autopilot flies it to an airport and sets it down upright.
- The frame strip between ramp and upper door of the A400M is gone.

## 10.8.0

- **Winch** for the tiltrotor (`classic/winch.js`, test `classic/winch.test.mjs`): one button, WINCH → HOOK UP → RELEASE. Lifts the airport's vehicles, any parked plane, and three crates that appear nearby. The hook finds its height by itself, the tiltrotor steers itself over the object when the stick is let go, the load swings and calms down. Let go high up and it comes down on a parachute. Heavy loads climb slower.
- PLANE with a load: about 160 km/h, rotors half forward. The autopilot carries a load to an airport, stops above the runway and gives the controls back.
- What falls into the sea goes back to its place.

## 10.8.1

- C-130J and C-295 removed from the fleet (models, paint, seats, cabin floors). "Heavy lift to Gan" is flown with the A400M, "Supplies for the north" with the tiltrotor. Both models stay in the git history (commit 2f3da8e).

## 10.9.0

- **ATR 72-600 and ATR 42-600**: new outside from the models by AF267 (Sketchfab, CC BY 4.0), fitted by `tools/build-atr.py` (shared parts in `tools/artkit.py`, `glbkit.py`). Windows, airstair, cargo, service and exit doors are cut into the artist's skin where the walk-in cabin has them; the cabin and cockpit are the ones the game already had. New: gear doors, spoilers, wipers, wheels with pictures.
- **Dornier 228**: new outside, doors and cabin lining from the model by helijah / Emmanuel Baranger (Sketchfab, CC BY 4.0; his FlightGear package of the same model says GPL), fitted by `tools/build-dornier.py`. Double cabin doors and both cockpit doors open. 12 seats.
- **Recorded sounds** (`classic/audio`, cut by `tools/cut-sounds.py`, all CC0): a Dash 8 Q400 propeller under every propeller aircraft, tuned to its own blade note; a jet engine; a helicopter rotor for the tiltrotor; tyre skid, splash and thunder. The made sounds stay underneath and take over if a file is missing.
- Measured memory at iPad Air 4 screen size: 5 to 12 MB more than 10.8.1.

## 10.12.0
- CALL at Velana: on foot outside, or in a plane that has stopped, tap CALL and choose a fuel truck, pushback tug, catering truck, baggage tractor, cargo loader or crew van. One that is already at the airport comes to you (nothing new is made), and goes back when you leave.

## 10.11.0
- The Airbus A400M has a new outside: "Airbus A400M Atlas" by mgg8 (CC0). The walk-in hold, ramp, doors and cockpit were drawn again to fit it.
- New at Velana: catering trucks (by rwy00, CC BY 4.0) with a box that lifts to the plane's door, and baggage tractors with two carts that follow them (by PromptKettle, CC BY 4.0). All can be driven, also from the start menu.
- The parked cars moved from the apron to the public car park behind the terminal.
- The panel lines on the wings follow the real wing edge.

## 10.10.0

- **Airbus A320**: new outside from the model by drcrazzie (Sketchfab, CC BY 4.0), read by `tools/extract-a320.py` and fitted by `tools/build-a320.py`. Its windows, doors, exits and holds are cut open where the game's cabin has them; cabin, cockpit and holds stay. The wheels, wheel doors and flaps move the way the artist's skeleton moves them; spoilers added. Classic wingtip fences.
- Measured memory at iPad Air 4 screen size: about 4 MB more than 10.9.0.

## 10.13.0

- All three terminals of Velana can be walked through, laid out after the airport's own map (velana.macl.aero/map) and photographs supplied by the owner. Colours and names are plain; brands are left out.
  - Terminal 1 (`classic/terminal-one.js`): check-in 1 to 47, passport control, security, shops, food court, gates A01 to A12 and B01 to B06, mezzanine, lounge, arrivals, belts 1 to 5, seaplane check-in. New shell in `classic/terminal.js`.
  - Seaplane terminal (`classic/terminal-sea.js`): check-in 01 to 32, gates to the docks, open court with moving stairs and lifts, three floors of lounges. The outside is Kandu's; its painted rooms (`V.rooms`) are hidden while the real ones are there.
  - Terminal 2 (`classic/terminal-dom.js`): arrivals with two belts, desks A to E, food, check-in 01 to 28, security, gates 01 to 06, lounge upstairs. Its shell is in `classic/terminals.js` and stands in place of three of Kandu's buildings.
- An inside is built only when someone is near and thrown away afterwards (0.7 to 3 MB each). Memory at the gate is the same as in 10.12.0.
- Kandu's old Terminal 1, its bridges, masts and red lines no longer show through the new one (`kandu-preview-velana.js`, `velana-air.js`).
- Start menu: "Explore the terminals" offers the three terminals.

## 10.14.0

- The old Lyzal floatplane is gone. `TwinOtter` is now a land plane on fixed wheels (`fixedGear` in `FLEET`), made by `tools/build-twin-otter.py` from the airframe of the Kandu seaplane (apo) with the Lyzal cabin, cockpit, doors and paint. It stands at Terminal 2 of Velana.
- The Kandu seaplane is the only seaplane: it flies the water mission, and 30 more of them are tied up at the docks (`classic/dock-seaplanes.js`: instances of its two coarse shapes, solid, loaded when somebody comes near).
- Both have the shape of the real DHC-6, measured against recordings of one (`tools/kandu_airframe.py`): a body 1.96 m wide, a higher and blunter nose, a low and broad windscreen (90% of the body's width) with slim posts, a swept fin, two small fins on the tailplane, slab floats and upright struts. `tools/build-seaplane.py` writes the seaplane to `classic/models/seaplane.bin`.
- The Kandu seaplane wears its real paint again. Its paint picture keeps data under a clear alpha, which a canvas throws away: `rawPicture` in `classic/kandu-visuals.js` hands it to the graphics card untouched.

## 10.15.0

- The map screen no longer makes the same tiles over and over (`ui-map.js`): tiles are made as large as they are shown, two at a time, within a budget. Memory while zooming fell from about 365 to 197 MB.
- The old airport model and its hidden floors are gone. At Velana the ground is what is drawn (`velanaGround` in `index.html`); it was wrong in about a tenth of the places on land.
- The gangways between the quay and the docks can be seen and walked on (they were drawn from below only), and three of them reach a dock now (`velana-dock.js`).
- Railings where one could walk off a floor: over the check-in hall of Terminal 1 and at the lounge of Terminal 2.
- Nobody stays stuck: after 3 seconds of pushing without a way out, or after falling out of the world, one is back on the last safe place (`unstick`).
- 39 MB less while playing, 5 MB less to load: the seaplane's pictures no longer come with a whole second plane, building kits are let go.
- The offline copy leaves out old previews and the old Kandu page.

## 10.15.1

- Removed what no page of the game uses: four old preview pages, the old Kandu page with its own planes, flight and menus, and their tests. The game and `lite.html` are unchanged.

## 10.16.0

- New start and loading screen: Funadhoo from the game's own map with the ATR 72-600 (`classic/start-funadhoo.webp`), text and line icons (`classic/start.css`, made by `tools/make-start-css.py`). The picture is let go of while flying. `lite.html` keeps the old screen.

## 10.17.0

- **Airbus A330-200**: new outside from the A330-243 of "airbus a330s (remake)" by piggyrockstarYT (Sketchfab, CC BY 4.0), fitted by `tools/build-a330.py`: one smooth level skin, six-pane windscreen, better wing used on both sides, wing and main wheels where the real ones are; cabin, cockpit, doors and holds stay.
- Walking: the walker has a width (`BODY`, `keepOff`, `moveBody` in `index.html`) and no step crosses a wall from either side; STEP BACK button and quicker way out when stuck.
- The jet bridge at rest stands beside the nose instead of across it.

## 11.1.0

- The map, buildings and sea of version 10.30.1 are back.
- New picture in the main menu, and anyone can put in one of their own (Menu picture).
- Parked planes settle on their wheels when the ground near them has loaded.

## 10.30.1

- Rolling backwards keeps its direction at any speed (`stepBack` in `classic/handling.js`, test `classic/handling-back.test.mjs`); lever closed or brake: it stops.
- A tablet holds three planes at once and lets go of the pictures of planes that came later (`letGo`, `tidyMemory`), opens two map tiles at a time while flying, and gives way when the graphics chip reports that memory is short.
- A failed read of the sky's light no longer turns the shade black (`sky.js`); broken dots take the colour of their neighbours (`kandu-colour-preview-post.js`).

## 10.30.0

New controls and menus of clear glass, and engines one by one. No picture files were added and nothing blurs the 3D view, so memory stays the same.

- **Engines** (`classic/engines.js`): each has its own switch, start, propeller or fan, sound side and, if wanted, its own lever. One that is off pulls the nose gently to its side; the autopilot holds against it. The tiltrotor's two rotors are joined by a shaft.
- **On foot**: look at an engine, the wing, the tail, a wheel or a door and a card comes up: start and stop, flaps, nose, roll and rudder trim, parking brake, doors. Whoever flies that plane next finds it as it was left.
- **Controls** (`classic/glass-ui.js`, `classic/glass.css`): stick and trim at the left thumb, power, brakes, wheels, flaps and the rudder at the right (or changed over in the settings), the plane with its engines, a drawer with its parts. The bar, map, engine and autopilot panels slide away like drawers and leave a tab. Settings: Easy or Pilot buttons, steering by tilting the tablet, a lever for each engine, stick hidden.
- **Menus** (`classic/menus-glass.css`, made by `tools/make-menus-glass.py`): FLY takes off with the plane and place of last time and is the loading bar too; a tap while loading is remembered. Plane and place in two steps. The pause menu is a list at the side.
- Test: `node classic/engines.test.mjs`.

## 10.29.0

Faster start and less memory, same look and features.

- The satellite map, islands, airport and planes load side by side. `index.html` names every script the start needs (list written by `tools/stamp-cache.mjs`) and asks for the first scenery packs early (`__early`, used by `pack.js`).
- `assets/sky/blue.bin`, `assets/folk.bin` and `data/velana.bin` lie beside `p/base.png` instead of inside it, so the first steps need not wait for the whole pack.
- Only the first planes load at the start on a tablet; `sw.js` keeps the others on the device afterwards.
- `chart.js` keeps the numbers of a map tile as squares, and an even square as one number: about 0.2 MB a tile instead of 1.6 MB.
- three.js, its loaders and the BVH library are minified (esbuild). Three scripts no longer load twice. Removed `p/sound.png`, which nothing used.

## 10.28.0

- Cars, airport vehicles and boats have engine sounds from real recordings (CC0, `classic/vehicle-samples.js`, cut by `tools/cut-vehicle-sounds.py`): starting, running through the gears, stopping, and air brakes on lorries and buses. The sound made in code stays as the fallback.
- Fixed: after sailing a boat, changing the view or getting into something else could fail.

## 10.27.0

- New plane: Airbus A350-1000, 363 seats, from "A350 V5" by Newbie99999993 (CC BY 4.0), made by `tools/build-a350.py` and painted by `tools/make-a350-livery.py`. It parks at T1-5. Walk-in cabin with two aisles and eight doors, own engine sound.
- The pictures in the plane menu now have five rows.

## 10.26.1

- Jet sounds: no more voices of passengers in the loops for climb and take-off, no whistle in the idle. These loops are now made only of what sounds all the time in the recordings (`steady` in `tools/cut-engine-sounds.py`).

## 10.26.0

- **Engine sounds from real recordings, blended live** (`classic/engine-samples.js`): idle, middle and full power, start and stop for jets, turboprops, PT6 turboprops, the tiltrotor and a piston engine. They follow the lever with the delay of the real engine, get brighter while speeding up, and turn at the true blade speed of each plane.
- One line for every engine in `ENGINE_LAYERS`; how to add or tune a plane stands at the top of the file. Where a recording is missing, the made sound of `engine_audio.js` plays as before.
- The recordings are CC0 (`data/credits.json`), cut by `tools/cut-engine-sounds.py`. Only those of the running engine are kept in memory.
- Inside the cabin and cockpit the engines are less muffled.

## 10.25.0

- **Embraer Legacy 650**: a private jet for 13, 26.2 m, registration 8Q-LZV, stand T2-9. Front lounge, dining table for four with a sideboard, rear lounge with a sofa, galley and lavatory, all walk-in. Its door is its own stairs, with lower steps that fold out. Outside and cockpit from helijah's ERJ 145 (CC BY 4.0), shortened by `tools/build-legacy.py`; paint by `tools/make-legacy-livery.py`.
- Starting where another plane stands (a runway end, an apron, a stand): that plane now moves to a free stand first (`clearSpots` in `index.html`), so two planes no longer end up in one another.
- Walking out of a plane over its own stairs no longer stops in the doorway (`classic/cabin-walk.js`; it also happened on the Dash 8).

## 10.24.0

- **Copy liveries.** Paint shop, Design: "Save this design" keeps it with a name and a picture in My designs, "Copy to other planes" puts it on any number of planes at once. Colours, drawings, words, stickers and photos are laid out again for each plane's nose, body and fin (`classic/livery-copy.js`); every plane keeps its own registration.
- **Stair trucks** at Velana and at every airport with 1,700 m of runway or more. Drive one, raise and lower the steps (2.7 to 5.6 m), tap DOCK to line up with a door, or CALL one. Jets that stand away from a bridge get one by itself instead of steps that were simply there. The chassis is the catering truck's, so it costs next to no memory (`classic/stair-truck.js`).
- **No more skidding while taxiing.** A plane turns round its main wheels and never sharper than its tyres can hold; it used to turn up to 70 degrees a second at 30 kn and slide sideways.

## 10.23.0

- **Airbus A321**: the A320 made longer the way Airbus does it, with whole window sections ahead of the wing and behind it. 44.7 m, 200 seats, walk-in cabin and hold, own livery and registration 8Q-LZK, stand T1-2. Heavier than the A320: it lifts off at about 150 kn and wants 2,000 m of runway. Built by `tools/build-a321.py`.
- Jet bridges: the far corner of the docking head has a wall and a floor, so nobody walks out of the aircraft door and falls onto the apron.

## 10.22.0

- **Kitesurfing.** Ride a kite in the lagoons of Hulhumalé and Funadhoo: "Kitesurfing" on the start screen, or RIDE KITE on the beach and in the water. The stick chooses the way, the slider the kite's power; hold JUMP and let go. Front flip, back flip, spin, board grab and one hand off, with points for tricks, height and time in the air.
- A kite rides across the wind. It gets at most 25 degrees above that and is slower there, so the way upwind is a zigzag. The arrow at the top shows the wind.
- Easy kitesurfing (Settings, on at first) turns back before the beach and only starts tricks there is time for. Switched off, a late trick ends in the water.
- The rider and his controls are in `kitesurfers.js` (`ride`, `leave`, `trick`), camera and points in `index.html`. About 1 MB of memory.

## 10.21.0

- **All menus have the look of the new start screen**: paint shop, drawing board, missions, map, aircraft viewer, doors, vehicles, cockpit switches, replay, crash card, mission result and autopilot bar. One stylesheet for all of them, `classic/menus.css`, written by `tools/make-menus-css.py`.
- **Paint shop** in five pages: Plane, Design, Colours, Name, Photos. Choose a part first, then its colour. Missions can be shown by kind, doors are sorted.
- **Seaplanes fly to resorts.** A floatplane starts at, flies to and lands by itself at the resorts and islands with a seaplane dock, Velana's seaplane terminal and the lagoon at Funadhoo. The map shows those places while flying one. The runway guide no longer asks a floatplane for wheels.
- The pictures in the flight planner show the right planes in their real paint.
- Kite lines are 27 m long, thin and grey.
- Fixed: white buttons with white words in the replay and cockpit switch panels.

## 10.20.0

- **Kitesurfers.** Three riders each in the east lagoons of Hulhumalé and Funadhoo, by day. Each has his own clothes, kite, board and speed and picks his own way: across the wind, small jumps with a splash, and turns before the beach or the reef's edge by taking the kite over his head. They keep clear of each other.
- The figure has a skeleton: feet stay on the board, hands on the bar, knees take up the chop and the landings, and the body leans against the kite.
- In a thunderstorm two of them wait in the water and the third rides slower without jumps. There is always a light breeze for them, even when the wind is set to calm.
- About 2 MB of memory, loaded only near these lagoons. Switch: Settings, Graphics and traffic, Kitesurfers.
- The windsocks and the sea now follow the wind strength chosen in the settings at once.
- **No more falling into the sea.** On foot the edge of a dock, quay or boat holds you back, also when you jump, and small gaps are stepped over. If you still end up above the water you are set back on the deck. To go in on purpose tap SWIM at the edge, or walk in from a beach.

## 10.19.0

- **Sea animals.** Up to three eagle rays (1.2 to 3 m wide) and four blacktip sharks (1.1 to 2.3 m long) swim in the shallow lagoons near you, each a different size. They turn away from beaches and deep water and flee when you swim close.
- They cost about 3 MB of memory, load only when a lagoon is near, and can be switched off: Settings, Graphics and traffic, Sea animals.
- The shark model is licensed for non-commercial use only. Take it out before the game is ever sold.

## 10.18.0

- Landing guide: a small dial under the little map with one short line (`classic/landing-help.js`, `classic/flight-v81.css`); at the left edge where the buttons leave no room.
- Pause menu and settings: a short list with the flight in view, settings in six groups (`classic/pause.css`, made by `tools/make-pause-css.py`; `pausePage`, `pauseOpen` in `index.html`).
- Changing the graphics quality no longer uploads pictures that were already let go of.

## 12.4.0

The Antonov An-22 (`tools/build-an22.py`, from the FlightGear model, GPL v2 or later). Vehicles drive up the ramps of the An-22 and the A400M, are tied down and travel with the plane (`classic/cargo-hold.js`).

## 12.3.2

Players whose networks let no direct connection through reach each other by way of a relay. Its addresses and key stand in `classic/relay.txt`, pasted from the relay's own page in any layout (`readRelay` in `classic/online.js`). That file is public: nothing else belongs in it. `classic/check.html` shows which part of a connection works.

## 12.3.0

Voice chat for those who fly online (`classic/voice.js`), the same as in the kite game: no word to type, one chooses Off, Near me (3 km) or Everyone. Off until turned on. It goes over the connections that `online.js` has anyway; nothing is recorded. Who hides somebody does not hear him and is not heard by him. The names of the others show at any distance.

## 12.1.0

Online, the cars, airport vehicles and boats of the others are drawn as well (`classic/online-rides.js`): copies of the ones that are already there, so nothing is loaded. The one that stands here is put aside while somebody drives it. The list says what everybody drives.

## 12.0.0

- **Fly online.** One open sky for everybody: type a name and see who is there, what they fly and where, in a list, on the map and over their planes in the sky. "Fly there" starts beside somebody. `classic/online.js` holds the rules (up to 16 in a sky, then the next one; name and place every 1.5 s; those within 15 km also send how the plane lies, 15 times a second), `classic/online-ui.js` the panel and names. Games talk directly (WebRTC) through `lib/trystero.min.js` (Trystero 0.27.1, MIT, bundled with esbuild); public relays only introduce them.
- The nearest are drawn (four on a computer, two on a tablet, one while a tablet struggles) and take the places of the computer's planes (`setGuests` in `classic/aircraft-preview-traffic.js`). A type that is not in memory is shown as the most similar one that is: nothing is loaded for others. No collisions with players.
