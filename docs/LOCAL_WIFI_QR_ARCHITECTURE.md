# ROLLO. LIVE WALL — Same-Wi-Fi QR connection architecture

Status: product/technical design, not implemented yet.

## Product decision

The primary connection mode is LOCAL ROOM: every camera device and the display are on the same Wi-Fi network. Photos travel directly across the local network; photo bytes are not uploaded to a cloud photo store.

The intended guest flow is one scan:
1. The display host starts a room.
2. ROLLO shows one QR code and a short fallback room code.
3. Each guest scans the QR with the normal phone camera.
4. The guest page explains that photos will be sent to the room, asks for an explicit Join confirmation, then asks for camera permission only when the guest starts shooting.
5. Photos appear on the display automatically.
6. Host can pause incoming photos, remove a participant, clear the wall, or close the room. Guests can stop sharing and leave.

No manual SDP, ICE, IP-address, or copy/paste steps in the normal flow.

## Important browser/platform constraint

A static GitHub Pages website cannot act as a LAN server, discover peers on a private Wi-Fi network, or receive inbound connections. A QR code by itself only carries data; it does not create a local signaling channel. Browsers also restrict local-network access and camera permissions, so a generic local-IP HTTP join page is not a dependable cross-browser solution.

Consequently, one-scan, same-Wi-Fi joining across arbitrary phones/tablets requires a small host-side local receiver/companion service. The guest UI can remain browser-based and install-free, but the receiver is a separate component. Do not present one-scan LAN connection as working until this component exists and has been tested.

A pure browser-to-browser fallback without a receiver would require an additional return step (for example, a second QR scan carrying the WebRTC answer), which does not meet the one-scan goal.

## Proposed architecture

### Phase 1 — Local Receiver (required for one-scan LAN mode)
- Build a small ROLLO Receiver for a Mac/Windows host (initial supported host platforms).
- Receiver joins the same Wi-Fi as guests, starts a room-scoped local signaling and photo relay service, and displays the room QR.
- The QR opens the hosted ROLLO guest UI and contains a high-entropy, short-lived room capability plus the receiver's LAN endpoint.
- Receiver advertises/discovers its local endpoint using supported platform networking; the guest browser connects only after explicit user consent.
- Use an HTTPS/WSS-capable, trusted local endpoint strategy before enabling camera capture in the browser. Do not assume a self-signed certificate or plain HTTP will work on iOS Safari.
- For photo delivery, prefer WebRTC DataChannels when connectivity and browser support are verified; use an authenticated local HTTPS upload/WebSocket relay fallback where platform security rules allow it.
- Keep the signaling service and photo relay on the LAN. Do not send photo bytes to a cloud service in LOCAL ROOM mode.

### Phase 2 — Browser guest experience
- Guest opens from QR, sees room name, host/display name, participant count, and a clear photo-sharing consent summary.
- Join is explicit; camera permission is requested only after tapping the camera action.
- Show connection states in friendly Japanese: 「ルームを確認中」「接続できました」「写真を送信中」「再接続しています」.
- On network loss, queue a small number of unsent photos locally and retry while the room remains open; show pending state and let the guest cancel.
- Never silently join, enable the camera, or transmit a photo.

### Phase 3 — Local room protocol
- One display host with multiple camera guests; star topology, not peer mesh.
- Initial target: 1 display + up to 10 camera guests. Validate memory, bandwidth, and rendering before raising the limit.
- Host controls: pause/resume incoming photos, remove guest, close room, clear wall, choose GRID/FILM/COLLAGE.
- Guests: stop sharing, leave room, see delivery status.
- Session secrets: cryptographically random, scoped to one room, expire when room closes or after a short inactivity timeout. Never put reusable credentials in the QR.
- Validate image MIME type, dimensions, and size; rate-limit per guest; deduplicate by photo ID; use bounded queues and backpressure.
- Local-only storage by default; no persistent photo archive on the receiver. Host can clear the display and room cache. Guests retain their own originals unless they choose otherwise.

### Phase 4 — Platform support
- Initial receiver host: Mac and Windows.
- Guest devices: iPhone/iPad Safari, Android Chrome, Mac/Windows browsers, subject to local-network and camera permission tests.
- TV/projector: use a supported browser on the TV or connect the receiver host to the display via HDMI/casting.
- iPhone/iPad as the receiver host is a separate later milestone; iOS browsers cannot be assumed to host a persistent LAN server.
- Android receiver and native iOS receiver are later platform-specific projects, not implied by the browser guest UI.

## Visual and interaction requirements

- Match the ROLLO POP FILM CLUB design system: warm cream, charcoal, coral, butter yellow, mint and lilac; friendly camera mascot; rounded controls and clear spacing.
- Display screen: large room name, one prominent QR, readable fallback code, participant count, live-wall preview, Wi-Fi/LAN status, host controls.
- Guest screen: compact room card, host identity, explicit consent, one primary Join button, then camera setup and shoot screen.
- Use Japanese first with concise English labels.
- Accessibility: strong contrast, large touch targets, visible focus, reduced-motion support, readable QR quiet zone, and fallback room code.
- Error states must explain a next action (same Wi-Fi, check receiver is running, rescan, retry); never expose technical SDP/ICE blobs to normal users.

## Acceptance tests before claiming release

1. One QR scan joins an iPhone Safari guest to a Mac receiver on the same Wi-Fi.
2. Repeat with Android Chrome, iPad Safari, Windows browser, and at least one TV/projector display setup.
3. Photo bytes remain on the LAN; verify with network inspection.
4. Test guest join/leave, host pause/remove/close, room expiry, and stale QR rejection.
5. Test Wi-Fi drop/reconnect, duplicate sends, large images, simultaneous guests, and bounded memory.
6. Verify camera permission is requested only after explicit guest action.
7. Verify QR capability cannot be reused after room closure and is not logged or exposed in analytics.
8. Do not mark feature as supported until the tests pass on real devices.

## Current implementation status

The current GitHub Pages app is static and does not include a LAN receiver, local signaling server, or multi-guest photo relay. The existing manual WebRTC experiment is not the production one-scan experience. This document is a design decision and implementation plan only.
