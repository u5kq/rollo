# ROLLO LIVE WALL — LAN-first architecture

## Product decision

The primary experience is **same Wi-Fi, QR-only setup, local photo transfer**.

- One display device creates a room.
- The display shows one QR code.
- Each camera device scans it with the native camera app and opens the ROLLO join page.
- Guests confirm that their photos will appear on the shared display, then allow camera access.
- Photos travel directly over the local network whenever the browser's WebRTC ICE negotiation can establish a LAN path.
- The room coordinator exchanges only short-lived room membership and WebRTC signaling metadata. It must not receive photo bytes in the normal LAN path.

The interface must never ask people to copy IP addresses, SDP, ICE candidates, or technical codes.

## Important browser constraint

A static GitHub Pages site cannot advertise a local service, listen for LAN connections, or discover nearby browsers by itself. Mobile browsers also restrict local-network discovery and inbound server sockets. Therefore, **QR-only setup still needs a rendezvous/signaling service** to exchange connection metadata. This service is not the photo transport.

The intended QR contains a HTTPS join URL with an unpredictable, short-lived room token. It must not contain an IP address, private photo, or reusable credential.

## Topology

Use a star topology:

```text
             short-lived room/signaling service
                 /        |        \
                /         |         \
          camera A    camera B    camera C
                \         |         /
                 \        |        /
                  display / host
```

1. Host creates a room through the coordinator.
2. Coordinator returns a random room token and a guest URL.
3. Host renders the guest URL as a QR code and opens a WebRTC receiver.
4. Guest scans the QR, joins the room, and sends its WebRTC offer/candidates through the coordinator.
5. Host and guest exchange answer/candidates through the coordinator.
6. ICE chooses a direct host candidate on the same LAN when available. The UI reports **LOCAL CONNECTION** only after the selected candidate pair is verified as host/srflx on the same private network; do not infer it from Wi-Fi status alone.
7. Guest sends compressed photo data through its DataChannel to the display. Signaling messages carry no image bytes.
8. Host can pause, remove a participant, clear the wall, or close the room. Guest can stop sharing and leave.

## Network behavior and honest status

- Primary: direct WebRTC connection over the same Wi-Fi/LAN.
- Do not silently upload photos to a cloud relay if the local path fails.
- If local direct connectivity fails, show a plain-language recovery state: check both devices are on the same Wi-Fi, disable client isolation if applicable, keep both screens awake, and retry.
- A later optional relay mode must be explicitly opt-in, separately explained, and must disclose that photos leave the local network.
- Do not display a green "connected" indicator until the DataChannel is open.
- Do not display "local" until the selected ICE candidate pair is inspected and confirmed as a LAN path.
- Support one display plus multiple camera peers; use one peer connection per guest to the host, never a guest-to-guest mesh.
- Initial release target: up to 10 camera peers. Apply a per-room send queue and backpressure to avoid overwhelming the display.

## Security and privacy

- Room tokens must be cryptographically random, short-lived, and single-room scoped.
- Use WSS/HTTPS for signaling; reject cross-origin or malformed messages.
- Signaling service stores room metadata only, with automatic expiry and no durable guest profile.
- Consent copy appears before the guest joins: "撮影した写真は、このルームの表示画面にすぐ送信されます。"
- Show participant names on the host display; allow host removal and guest leave.
- Validate image MIME type and size before sending; limit concurrent sends and deduplicate photo IDs.
- Never retain photos on the signaling service.
- Close the room and invalidate QR/token when the host ends the session.

## UI states to implement

### Host / display
1. LIVE WALL landing page with **同じWi-Fiでルームを作成** as primary action.
2. Room creation progress and local-network readiness check.
3. QR waiting room: large scannable QR, short room label, guest count, Wi-Fi reminder, pause/close controls.
4. Connected display: GRID / FILM / COLLAGE layouts, new-photo animation, guest count, pause and clear controls.
5. Room ended confirmation and return home.

### Guest / camera
1. QR join URL opens ROLLO in the browser.
2. Room preview with host room name and explicit instant-sharing consent.
3. Optional display name; anonymous join is allowed.
4. Camera permission requested only after tapping **参加してカメラを開く**.
5. Camera screen shows local connection status and sent-frame count, without showing a photo preview before development unless LIVE WALL consent is active.
6. Leave / stop sharing action is always accessible.

## Implementation sequence

- Phase 1: LAN-first host and guest UI, room state machine, QR rendering from a real join URL, and accurate "not connected" empty states.
- Phase 2: provision a signaling coordinator (Cloudflare Worker + Durable Object or equivalent), room lifecycle, WebSocket signaling, and expiry.
- Phase 3: multi-peer WebRTC, local ICE candidate selection, image chunking, queue/backpressure, retry, and deduplication.
- Phase 4: real device QA on iPhone Safari, iPad Safari, Android Chrome, Mac/Windows browsers, and different home/venue routers.
- Phase 5: optional explicitly consented relay fallback only if the product later needs it.

## Current implementation status

- GitHub Pages frontend and manual 1:1 WebRTC offer/answer experiment exist.
- The current manual experiment is not QR-based, not multi-peer, and not a verified LAN-only transfer.
- No signaling coordinator has been provisioned.
- QR room creation, guest joining, local ICE verification, and multi-device transfer are **not implemented**.
- Do not describe LIVE WALL as ready until the real-device acceptance tests pass.

## Acceptance criteria

- One host QR is sufficient for each guest to join; guests never manually copy connection data.
- At least 5 camera devices can join one host display on the same Wi-Fi.
- Host confirms each guest and sees participant count update.
- Each photo appears once on the display without leaving the LAN in the normal path.
- Host can pause, remove, clear, and close; guests can leave.
- Wi-Fi interruption produces a clear reconnect state without losing unsent local photos.
- The UI distinguishes signaling-connected, data-channel-connected, and verified-local-path states.


## Signaling service scaffold (2026-12-24)

A Cloudflare Worker + Durable Object starter has been added under `workers/rollo-room/`.

- `src/index.ts`: short-lived room creation and WebSocket signaling relay.
- `wrangler.toml`: Durable Object binding and migration.
- `README.md`: deployment notes and scope.

This is source code only. It has **not** been deployed to a Cloudflare account, and the ROLLO frontend has **not** been connected to its endpoint. The current QR artwork remains a non-scannable visual preview. The Worker relays signaling metadata only; it does not receive photo files. LAN-only multi-peer transfer still requires frontend integration, ICE-path verification, and device testing.
