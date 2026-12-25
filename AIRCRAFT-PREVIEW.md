# Lyzal Air — aircraft systems preview 10.0.0

Based on production v9.9.1 (1b7fa8e276eb0b6513ef3b3f9f99c2a1c7af65e4). This is an isolated branch, not a production release.

## Scope and limits

- Keep existing Kandu map, terrain, ocean, island assets, renderer, quality settings, aircraft meshes/liveries, cockpit/terminal, missions, ground vehicles, boats and all existing player controls.
- Keep the existing 60 Hz flight integrator and 30 FPS render target. Independent fire state changes engine thrust only during damage; no healthy-flight retuning.
- Severe dry crashes detach the original nose, tail, wings and engine groups (centre stays the main rigid wreck) and gear after 1.25 s. They share original geometry/materials, limited to existing 16 mobile debris assemblies. No flexible vertices or copies of external simulator assets.
- Landing load thresholds distinguish firm, hard, gear damage, gear failure and breakup; sideways wing/gear loads and nose contacts use impact velocity. Normal landings remain in the existing ground integrator.
- Engine fires can persist independently after detachment. Wing spread is limited to attached engines. Each side has two extinguisher uses. Dry severe wrecks have a short fireball and up to 55 s of fire; water suppresses fire. Existing point particle pool stays at 144 in compact mode, with one extra 576-byte typed array for alpha. Impact burst stays at ten sprites on touch devices. No extra shadow lights or image assets.
- Existing recovery/crash card and inspect-wreck workflow remain. Preview has its own setting prefix; no offline installer/updater in this branch.
- No aircraft model rebuild, new flight controls, full wingtip or fuel-tank-specific damage, new independent positional sound effects, or new buoyancy solver yet. Those need separate assessment and device testing.

## Automated checks

Use Node 24+ from repository root:

    node tests/aircraft-preview.mjs

Tests cover actual imported flight/damage/debris modules and invoke the actual crash/recovery functions from index.html against a synthetic Three.js aircraft. They verify landing thresholds, unchanged takeoff behavior (~21 s, 209 km/h, 607 m), detached material and geometry identity, debris pose and ground contact, dry/wet fire and gear release, and mesh restoration. The HTML module and edited modules also pass Node syntax checks.

## Release gate (not yet completed)

Test the preview on BOTH iPad Air 4 and iPad 10th gen, one browser tab at a time, against the production build:
1. Cold launch and walk/drive/boat for 10 min; check menu, sound, map and loading.
2. Take off, normal autoland/manual land and taxi repeatedly. Check that no landing returns to menu.
3. Hard land, gear-up slide, nose/wing strike, overspeed, water impact, detached fire, extinguisher, walk around wreck, restart. Repeat ten cycles.
4. Compare in-game FPS and renderer.info.memory before/after repeated restarts, and use Safari Web Inspector memory timeline where available. Check for context loss or page reload. Do not promote if regular play is slower or memory trends upward.
5. Only after validation, review and cherry-pick the gameplay changes into a new production release, retaining production preferences and installer.

No physical iPad or full world browser test was completed in this branch. A 30 FPS minimum and a device-specific RAM ceiling cannot be certified by these unit tests.
