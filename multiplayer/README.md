# Lyzal Air v10.0.0 multiplayer preview — private Internet rooms

This isolated prototype leaves the production index, offline manifest, flight simulation, controls, assets and stable release unchanged. It adds a separate `multiplayer-preview.html` entry. The networking module and avatar geometry are created on demand, only after opening Play with friends. No chat, personal names or public room discovery. Private room codes contain 80 bits of randomness. Up to four clients; 8.3 position updates/second; remote visual interpolation, no authoritative collision physics. Remote cars reuse a locally available vehicle class model where possible; walkers and boats use low-poly proxies. Multiplayer aircraft, passenger seats, synchronized collisions, missions and audio are intentionally not implemented yet. Each player starts their local adventure independently; players need to select the same island to find one another. Distance culling at 250 game metres. Disconnecting removes peers and leaves local gameplay running.

## Deployment (not yet performed)

1. Sign in to your own Cloudflare Workers account.
2. From this directory run `npx wrangler deploy` and follow the Cloudflare authorization flow. This creates a Worker and one SQLite-backed Durable Object namespace; no database credentials are embedded in the game.
3. Copy the HTTPS origin returned by deployment into `classic/party-config.js` (do not enter credentials, a path or a token there). The Worker only accepts WebSocket connections from the configured GAME_ORIGIN, initially the Lyzal Air GitHub Pages origin. For a separate development origin change GAME_ORIGIN in wrangler.toml.
4. Publish the isolated preview page and its classic/party-* files to the same static game site (do not overwrite index.html). Confirm the dedicated relay /health URL responds before trying a room.
5. Test two browsers/devices over different connections, then four clients on the iPad Air 4th gen. Verify loading, disconnects, switching between foot/vehicle/boat and reconnecting. Do not merge into the main game until the on-device test passes.

The Free plan has published usage limits; evaluate real traffic and CPU duration before inviting more players. No guarantee of free unlimited hosting. The network relay is not deployed and cannot accept Internet players yet.

## Tests

`node multiplayer/protocol.test.mjs` from the repository root. Tests room code strength format, protocol bounds, vehicle type mapping, four-player cap and broadcast/leave using an in-memory adapter for the worker. Actual Cloudflare WebSocket and iPad gameplay testing remain outstanding.
