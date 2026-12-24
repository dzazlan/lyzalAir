# Flight controls & graphics — first improvement pass

This branch makes targeted improvements while preserving the original game and all existing planes.

## Changes
- Three saved flight-stick response modes: **Direct**, **Smooth** (default), **Gentle (kids)**. Low-pass smoothing applies to pitch, roll and rudder, not brakes.
- Keyboard throttle increments are based on elapsed seconds, rather than number of rendered frames.
- Reset held keys after the browser loses focus so an aircraft cannot keep turning after switching tabs.
- Refined ground effect so induced drag is reduced near the runway but never unrealistically falls to zero.
- Tuned aircraft fuselage paint and cockpit glass materials for more credible reflections without replacing the modeled geometry.
- Larger priority on airspeed and height above ground in the HUD, plus a compact HUD layout for narrow screens.

## Suggested manual QA (not yet run in a real browser)
1. Open the game at 30 Hz and 120 Hz and hold Shift for two seconds: throttle increments should match closely.
2. Try all three control modes on ATR 72 and A320, including touch input.
3. Take off and land an ATR 72 with flap/gear changes and verify ground effect and stall behavior.
4. Verify the cockpit and chase views have readable glass and fuselage finishes in daytime and dusk.
5. Test the flight HUD in portrait and landscape on iPad, and in a 720px browser viewport.
6. Switch away from the tab while holding a flight key, then return: the key must no longer be held.

## Next steps
Aircraft geometry and texture UVs need an asset-authoring workflow (e.g. Blender) and asset-by-asset review. The current models are Draco-compressed GLBs and were intentionally kept unchanged in this pass. Broader aerodynamic improvements should be calibrated and tested aircraft-by-aircraft rather than applying one approximation to jets, floatplanes and turboprops alike.
