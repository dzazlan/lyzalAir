# Lyzal Air v6.0.0 — International terminal and visiting aircraft

## Airport
- Terminal 1 now has walkable ground-floor check-in, an upper-floor international departures concourse, three real stairways, six gate lounges and dynamic gate displays.
- The existing nonfunctional jet bridges have been replaced with retractable, walkable bridges. The final segment is placed at each correctly parked aircraft's actual forward-left door sill. Empty gates have collision-enabled barriers.
- A330-200 and A320 now start at T1-1 and T1-3, respectively. The regional apron remains available for smaller aircraft. At a properly docked player aircraft, the existing ground stairs are hidden and reappear when appropriate.
- Enter from **Explore terminal**; walk upstairs and follow the numbered gates. Open the aircraft's forward-left door and walk or use **Board aircraft** at the sill.

## International AI traffic
- As of v6.2.1, three rotating international jet types: Airbus A320/A330-200 and Boeing 787-9. The 737-800 remains available to the player fleet, but is excluded from autonomous traffic. Boeing models are original lightweight procedural geometry, with simplified cabin, cockpit seats, functional forward-left door, fans and retractable gear.
- Visitor traffic starts with one already parked when approaching Velana, then schedules arrivals from the extended runway approach. Each eligible jet reserves a free compatible T1 gate before landing, follows runway exits and taxiway nodes, and stops at the exact stand position. Gate displays identify the simulated flight and origin.
- After a turnaround, unclaimed aircraft push back, taxi to a departure runway and take off when traffic and the player's position allow. Existing AI traffic and tablet performance caps remain in effect.
- Nearby parked visitors offer **Fly**, **Edit livery**, or **Board visitor**. These transfer that specific aircraft into the player's controllable parked fleet for the current session. Its livery is saved locally and can be reused by the same visitor type and gate.

## Photo livery
- Paint shop → **Import aircraft photo**: locally removes common background colours, estimates aircraft orientation and body/tail bounds, and normalizes the visible paint to the selected model's side-projection texture. The design remains below drawn layers, stickers and text.
- Use a straight, full side-view with a simple background. Inspect the cutout, adjust background-removal strength and override nose direction if needed. Import one view per side for accurate lettering; the optional both-sides setting mirrors the source.
- **Use this livery for AI flights** saves a model-specific design in existing local IndexedDB. Currently active and future AI copies of the same type receive it; **Restore AI default** removes that override. No photo leaves the device.
- Extraction is a local image-processing approximation, not semantic AI segmentation or reconstruction of hidden surfaces. Complex backgrounds, occlusion, oblique views and differently proportioned aircraft may require manual edits.

## Validation
Tested all existing 12 aircraft models using the actual Draco decoder; actual Airbus doors and Velana GLB docking, stair/floor raycasts, legacy bridge removal, Boeing shape/door/gear data, AI stand allocation, arrival/taxi/claim and pushback transitions, photo pixel mapping, syntax, and existing physics/graphics/audio/menu regression tests. The execution environment does not have a working browser executable, so full interactive WebGL rendering and physical iPad performance still need a playtest.
