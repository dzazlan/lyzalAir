# Lyzal Air v4.0.0 — graphics and performance candidate

## What changed
- Balanced (30 FPS), Performance (60 FPS), High and Ultra (60 FPS) rendering targets. Actual FPS depends on device and scene. The fixed 120 Hz flight physics step remains intact. Adaptive resolution uses render intervals, with hysteresis and a hardware-independent pixel budget; on overload it also lowers vegetation, cloud and water detail, recovering gradually.
- Smooth directional wave normals in every tier, expensive fine wave turbulence and shoreline foam limited to nearby high-quality water, and seabed shading restricted to mapped shallow/coastal water. Corrected the shoreline texture to use canvas alpha for soft reef gradients rather than its unpremultiplied RGB channels.
- Clouds use a softly textured, shaded procedural puff, per-distance/density budget and back-to-front ordering. Existing cloud cover choices and fly-through fog volumes remain independent of visual density. Sky/sun palette and aircraft gloss have been recalibrated; the existing GLB meshes, liveries, controls and gameplay are retained.
- Capped atlas dimensions, reduced default touch rendering pixel budget, single Draco worker on touch devices, background simulation/render suspension, recovery into Performance mode after WebGL context restoration, and lower balanced shadow-map cost.
- Menu version is v4.0.0. Render statistics count actual flight frames instead of display refreshes.

## Verification
Run from repository root:
```sh
node physics.test.mjs
node graphics.test.mjs
# Optional Linux/Mesa GLES 3 shader snippet compilation
python3 shader.test.py
python3 -m http.server 8080
```
Both Node test suites passed in the development workspace. Syntax validation of all edited JavaScript and the inline module also passed. The water, cloud (vertex and fragment), sky and terrain GLSL snippets compiled in a standalone Mesa OpenGL ES 3.2 context. This does not replace Three.js full-program/WebGL integration testing.

## Real-device release gate
The cloud browser could not create a WebGL context on the original live build and the local Chromium executable was unavailable, so this candidate has not yet been visually rendered or GPU-benchmarked. This is intentionally a review branch, not a verified production deployment.

On a 10th-generation iPad: open the candidate in Safari and then test from an added-to-home-screen icon. Select Balanced and enable MENU → Scenery stats. Record actual FPS, crashes/reloads, draw calls and resolution through a 20-minute flight. Repeat in Performance. Check Velana runway, Funadhoo coast, high-altitude ocean, sunrise/night, broken clouds, cockpit, aircraft inspector, paint/livery, walk/drive, traffic, missions, floatplane wake, rough landing and damage. Background/resume several times and rotate the iPad. Verify HUD and touch controls, no black/incorrect shaders, no disappearing nearby collision surfaces, and no sustained stutter. Target 30 FPS in Balanced; 60 FPS in Performance is aspirational rather than guaranteed.

The supplied GLBs were preserved rather than remeshed, so this is a renderer/material upgrade, not a replacement aircraft art pack.
