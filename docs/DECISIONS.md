# ROLLO Decision Log

This file distinguishes decisions already made from proposals and unresolved questions.

## Confirmed product decisions
- Brand: ROLLO.; lowercase soft-typography wordmark; tagline "Life, in film."; developer folio.
- Core experience: ACD (Disposable Camera, Connection, Developing).
- Normal shooting flow does not show captured photos before development.
- Retakes are disabled in the disposable-camera experience.
- All members can shoot.
- Collaboration model: each member shoots on their own device; photos are collected later.
- Camera default filter and per-shot filter override both exist.
- Initial filter concepts: GOLD, SOFT, CLASSIC, FLASH.
- Developing duration is selected from presets.
- LIVE WALL layouts: COLLAGE, GRID, FILM.
- LIVE WALL publishes photos immediately after capture when explicitly enabled.
- PHOTO CHALLENGE is optional.
- PHOTO CHALLENGE supports shared themes plus individual themes.
- Individual themes: up to three per member.
- Owner can set members' themes; members can set their own.
- Shooting screen shows one main theme and up to two secondary themes.
- Initial prototype target: browser PWA, with GitHub Pages as a prototype host rather than assumed production infrastructure.

## Proposed, not yet confirmed
- React + Vite + TypeScript.
- Dexie as an IndexedDB wrapper.
- Initial development presets: 15m, 1h, 3h, 12h, 24h.
- FILM JOURNAL, GROUP SHUTTER, MEMORY NOTES, PHOTO STRIP, TIME CAPSULE, MEMORY GUESTBOOK, FILM ARCHIVE.

## LIVE WALL network investigation — proposal

The current GitHub Pages prototype only stores the LIVE WALL preference; it does not establish device connections or transmit photos. Do not describe LIVE WALL as working until tested on real devices.

### PHASE 25 prototype implemented
1. Local-first transport: WebRTC RTCPeerConnection + RTCDataChannel with an empty ICE-server list, intended to test direct same-LAN connectivity only.
2. Manual signaling: the display creates an SDP offer; the camera device pastes it and creates an answer; the display pastes the answer. No signaling server is used in this prototype.
3. Photo transport: after an explicit LIVE WALL opt-in and successful pairing, the camera sends the locally saved JPEG in 16 KiB binary chunks. The display reconstructs and displays the received photo.
4. Scope: currently one camera-to-one display, manual copy/paste pairing. Multi-camera rooms, QR pairing, automatic signaling, STUN/TURN fallback, reconnection, and fullscreen presentation are not implemented.
5. This is a network experiment, not a supported/released feature. No real iPhone/iPad/Mac or router test has yet confirmed that it works.

### Validation order
- Two devices on the same home Wi-Fi: one display, one shooter.
- Three or more shooters connected to one display.
- Different Wi-Fi networks / mobile hotspot.
- Router client isolation and network interruption.
- iPhone/iPad Safari and desktop Safari/Chrome.
- Large image transfer, duplicate prevention, reconnect, and stop behavior.
- Verify that normal shooting UI still never previews a captured photo.

### Constraints
- GitHub Pages is static hosting and cannot itself provide WebSocket signaling or a TURN relay.
- WebRTC still requires signaling before peers can connect; STUN/TURN and ICE determine whether a direct path or relay is used.
- Same Wi-Fi does not guarantee device-to-device reachability; router isolation and browser privacy/network policies can block it.
- Do not assume local network discovery by scanning private IP ranges. Pair devices through an explicit room/pairing flow.
- Never claim support until the real-device/network matrix above has passed.

## Open decisions
1. Final master-album ownership and distribution.
2. LIVE WALL retention/deletion after stopping.
3. PHOTO CHALLENGE main-theme switching behavior.
4. Whether a photo can be associated with multiple themes.
5. Challenge completion/progress semantics.
6. Whether members can edit their own themes after owner assignment.
7. Final development preset durations.
8. Device-specific flash support and fallback behavior.
