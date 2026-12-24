# ROLLO Room Signaling Service

This Cloudflare Worker is the short-lived rendezvous layer for QR room joining.
It relays WebRTC offer/answer/ICE metadata only. It does not accept or store photos.
Photo bytes are intended to travel over the peer-to-peer WebRTC data channel.

## Deploy

1. Create a Cloudflare account and install Wrangler locally.
2. From this directory, run `npx wrangler login`.
3. Run `npx wrangler deploy`.
4. Set the resulting Worker URL in the ROLLO frontend environment as `VITE_ROLLO_SIGNAL_URL`.

## Current scope

- Random 128-bit room IDs.
- One-hour room expiry.
- WebSocket signaling and guest presence.
- No image upload endpoint and no photo storage.

The current frontend is not yet wired to this Worker. QR joining and multi-peer photo transfer must not be advertised as working until the frontend integration and real-device tests are complete.

## Network behavior

The WebRTC peer connection must use an empty ICE server list for the LAN-only first release. Do not add TURN or cloud photo relay as an automatic fallback. A connection must be labelled "local" only after the selected ICE candidate pair is checked and verified as a private-network path.
