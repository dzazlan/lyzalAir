# LyzalAir 5.0.0 — Cinematic renderer and tablet performance

This is a rendering and interaction update based on the user's iPad comparison with a cinematic browser driving-game reference. It preserves the twelve aircraft, interactive doors/cabins, missions, physics, vehicles, livery editing, airport and world geometry. It does not recreate the reference game's assets, and it does not replace the existing fleet GLBs with entirely new aircraft.

## Visuals

- Four original generated photorealistic-style source albedo tiles (grass, asphalt, concrete, coral sand) are cropped, seam-blended and downsampled to 512×512 WebP. Their combined download is 360,030 bytes. A shared low-resolution relative relief map is inferred at runtime; this is a visual approximation, not scanned PBR/normal data. Color/relief are shared across material instances. Old procedural materials remain as an error fallback.
- Real-world-scale detail on runways, taxiways, concrete slabs, roads, beaches and terminal materials; the marked domestic runway retains its existing painted markings. Atoll terrain preserves its vertex-color coastline and adds detail samples only at visible range. Short procedural verge tufts are generated in small slices, excluding paved and terminal areas, then rendered only nearby via the existing LOD pools.
- AgX tone mapping, adjusted sunlight and indirect fill, warm late-afternoon default for new players (saved custom time is retained), layered clouds, horizon haze, more restrained water colors/glints and improved environmental reflection proxy. Light frustum follows the focus and is snapped to texels to reduce shadow crawl.
- Local reusable contact-occlusion decals under low aircraft over solid ground only. This is an inexpensive approximation, not full-screen SSAO or ray-traced reflections.
- Compact opaque-glass HUD, slimmer touch controls, responsive gesture travel, map and throttle; all original control actions kept. Adjusted chase-camera framing without changing simulation.

## Tablet budget

Cinematic/Ultra/Balanced aim at 30 FPS on touch devices; Performance starts at 60 and can fall back to 30 on sustained overload. Internal touch-device render resolution capped at 2.2 megapixels, with adaptive resolution and existing weather/vegetation/detail reductions. High/ultra shadow maps reduced to 1536/2048 from 2048/3072. No heavyweight screen-space AO, ray tracing or additional fullscreen render targets. The optional in-game Performance monitor shows measured frame rate, target, draws, triangles and render scale. These are targets, not a measured iPad benchmark.

## Asset provenance

Built-in image generation; original generated source atlas prompt:

> Create a photorealistic game material source atlas, square 2048x2048 if possible. EXACT 2 by 2 equal square quadrants, each filled edge to edge with a different flat orthographic top-down photographed PBR ALBEDO material, NO border, NO labels, no text, no objects, no directional shadows, no highlights, no perspective, no horizon. Top left: short mown tropical airport grass from straight down, olive-green slightly dry mixed with darker blades and small soil gaps, natural subtle mottled variation. Top right: dark coarse gray weathered airport asphalt, fine visible stone aggregate, subtle patching, no markings. Bottom left: warm gray concrete airport apron, fine weathered concrete grit and faint oil stains, NO large slab edges. Bottom right: pale cream coral sand, very fine shell granules and small texture. Each quadrant tileable natural microtexture, neutral diffuse lighting, realistic material photography, restrained natural colors. This is for an actual 3D simulation material texture atlas and not a mockup or landscape scene.

Final game assets: `textures/grass-v5.webp`, `textures/asphalt-v5.webp`, `textures/concrete-v5.webp`, `textures/sand-v5.webp`. No external asset hosting required.

## Validation

`node fleet-geometry.test.mjs`, `node realism.test.mjs`, `node engine-audio.test.cjs`, `node physics.test.mjs`, `node graphics.test.mjs`, `node menu.test.cjs`, `node v5.test.mjs`, `python3 shader.test.py`.

Headless tests exercise actual Draco models, collision geometry, audio profile graph, adaptive cadence, material callbacks and fallback, touch sizing, reusable contact-occlusion lifetime, shader snippets compiled with Mesa GLES 3, and assets decoded offline. Full WebGL render and playback on an actual iPad 10th gen remain unverified. The cloud browser lacks a working WebGL context, so visual parity with the driving reference is not claimed. Existing aircraft models and procedural engine sound remain.
