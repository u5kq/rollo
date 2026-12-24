# ROLLO LIVE WALL — Multi-device product plan

## Product direction

Move LIVE WALL from a two-device experiment to a browser-first shared camera room: one host display, many independent camera devices, one album. The product should hide network complexity behind one QR scan.

## Device coverage

- iPhone and iPad: Safari; add-to-home-screen PWA is optional, never required to join.
- Android phones/tablets: Chrome and supported Chromium browsers.
- Mac and Windows: Safari, Chrome, Edge, Firefox where media and transport APIs are supported.
- Smart TVs and projectors: use the TV's browser when practical, otherwise connect a Mac/PC/iPad/phone by HDMI or casting and open the host display there.
- No native app or account required for the first join flow.

## Ideal setup: one QR, many devices

1. Host selects **Create LIVE WALL** and chooses a room name, photo layout, and optional room passcode.
2. Server creates a short-lived room ID and join URL. Host sees a large QR code, short 6-character room code, participant count, and a preview of room settings.
3. Each guest scans the QR with the normal phone camera. The URL opens ROLLO in Safari/Chrome; guest taps **Join & allow camera**.
4. Guest sees a clear consent screen: photos are sent immediately to the room display. They choose a display name or join anonymously.
5. Host sees each guest appear. Guest can start shooting. Photos are uploaded/transferred automatically and appear on LIVE WALL.
6. Host can pause incoming photos, remove a participant, close the room, and clear the display. Guests can stop sharing or leave at any time.
7. When the room closes, guests can optionally export/merge the album. Temporary server copies are deleted automatically after a defined short retention period.

## Recommended architecture

GitHub Pages remains the static frontend only; it cannot provide the real-time room coordinator, photo relay, or TURN service.

- Room/signaling: a small authenticated room coordinator (e.g. Cloudflare Worker + Durable Object) creates rooms, tracks participants, and broadcasts presence and photo events.
- Fast path: WebRTC direct transfer to the host when ICE confirms a viable route.
- Universal fallback: HTTPS upload to temporary object storage (e.g. R2) using short-lived signed upload URLs; room events notify the display to fetch each image. This works across different Wi-Fi/mobile networks without requiring every guest to connect directly to every other guest.
- Optional TURN: add a TURN relay for networks where WebRTC direct routes fail, with bandwidth and privacy disclosure.
- Do not use peer-to-peer mesh among every guest. Use a star topology: each guest sends once to the host/room, never guest-to-guest.
- Keep photo bytes out of the signaling channel. Store only room metadata, participant presence, and short-lived transport references there.
- Apply strict room expiry, unpredictable room IDs, rate limits, upload size limits, MIME validation, and automatic object deletion. No permanent server-side photo archive by default.

## Proposed scale and behavior

- Initial target: 2–10 camera devices plus one display.
- Later target: 20–30 cameras with queueing and adaptive image sizes.
- Display supports GRID, COLLAGE, and FILM layouts.
- Every image has a unique photo ID; retries are idempotent and do not duplicate photos.
- Offline capture remains saved locally. When the room reconnects, unsent photos are queued only if the participant still consents.
- Display receives thumbnails first, then full-resolution images when appropriate.
- Connection state is human-readable: Joining, Connected, Reconnecting, Offline, Sent, Failed.
- Host can pause/resume, remove one participant, close room, and clear all displayed images.
- Room link and QR are invalidated when the host closes the room.

## UX requirements

- Never ask guests to copy/paste SDP, ICE, IP addresses, or technical connection codes.
- Do not require all devices to be on the same Wi-Fi.
- Explain that LIVE WALL photos appear immediately before the user joins.
- Camera permission is requested only when a guest starts camera use.
- Provide a one-tap leave/stop-sharing action.
- Support Japanese and English together; use short labels and large mobile touch targets.
- Show a simple preflight check for camera permission, HTTPS, and network reachability.
- Offer a display-only URL for the host device and a join URL for guests.

## Implementation stages

### Stage A — UI and room model
- Redesign host create-room, QR waiting room, guest join/consent, participant list, camera-ready, LIVE WALL display, and room-ended screens.
- Keep the current manual WebRTC page as a developer-only experiment, not the normal guest experience.

### Stage B — Backend room service
- Provision Worker + Durable Object room signaling and ephemeral membership.
- Add room creation, join, heartbeat, leave, pause, remove, close, and expiry endpoints.

### Stage C — Photo relay and safety
- Add short-lived signed uploads, image validation, event notification, retry and deduplication.
- Add automatic cleanup and clear host/guest controls.

### Stage D — Direct transport optimization
- Add WebRTC fast path and TURN fallback after the relay MVP is stable.
- Measure success rate across iOS Safari, Android Chrome, desktop browsers, mobile hotspots, and restrictive routers.

### Stage E — Device and network QA
- Test iPhone Safari, iPad Safari, Android Chrome, Mac Safari/Chrome, Windows Chrome/Edge, and projector/TV display workflows.
- Test same Wi-Fi, different Wi-Fi, mobile hotspot, captive portal, interrupted connection, backgrounded phone, large images, and multiple simultaneous senders.

## Release gate

Do not label multi-device LIVE WALL as supported until the full join flow and photo delivery have passed real-device tests. The current PHASE 25 WebRTC manual offer/answer proof-of-concept remains experimental and is not the multi-device release.
