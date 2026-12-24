# ROLLO Room Signaling Service

This Cloudflare Worker provides short-lived room coordination for QR-based LIVE WALL joining.

- The Worker relays WebRTC offer/answer/ICE metadata and guest presence.
- It never accepts or stores photo bytes.
- Photos travel over WebRTC data channels between each camera and the display.
- WebRTC is configured with an empty ICE server list: no STUN or TURN relay is used. This is LAN-first and intentionally fails rather than uploading photos to a cloud relay when direct connectivity is unavailable.

## Deploy the room coordinator

1. Create a Cloudflare account and install Wrangler locally.
2. From this directory, run `npx wrangler login`.
3. Run `npx wrangler deploy`.
4. Copy the deployed Worker HTTPS URL (for example, `https://rollo-room.<account>.workers.dev`).
5. In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables** and create a repository variable named `VITE_ROLLO_SIGNAL_URL` with that Worker URL.
6. Re-run the GitHub Pages deployment workflow so Vite builds the frontend with the Worker endpoint.

The Pages frontend does not contain a hard-coded Worker URL. Until the variable is set and a new Pages build completes, the room-create action intentionally reports that the signaling server is not configured.

## Room behavior

- 128-bit random room IDs and a separate 256-bit host token.
- Host token is never included in the QR join URL.
- Room expires after one hour.
- One host display and up to ten guest cameras.
- WebSocket signaling forwards only SDP/ICE metadata and presence.
- No photo upload endpoint, object storage, or cloud photo relay.
- Host and guests can close their browser connection to leave.

## LAN-first network policy

The frontend creates peer connections with `iceServers: []`. This avoids STUN/TURN and cloud relay use. It does not guarantee every Wi-Fi router permits peer-to-peer device traffic: guest/client isolation, VLAN separation, VPNs, or browser network restrictions can prevent a direct connection. The UI must report a connection failure rather than silently moving photos to a cloud service.

## Status and release gate

The frontend now contains the QR room flow and WebRTC signaling client, but the service still needs to be deployed and configured. Real-device verification on iPhone Safari, iPad Safari, Android Chrome, and a host display is still required before LIVE WALL can be called production-ready.
