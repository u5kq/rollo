# ROLLO. — Wi-Fi-only app architecture

## Product decision

ROLLO. uses **the same local Wi-Fi network only** for LIVE WALL photo exchange in the initial release.

- No Cloudflare Worker, Durable Object, Firebase, Supabase, hosted signaling, TURN relay, cloud photo storage, or cloud fallback.
- Photo bytes stay on the participating devices and travel over a direct local connection.
- If local peer-to-peer connectivity is blocked by the router or device settings, show a clear connection error. Never fall back to the internet.

## Important browser limitation

The current public ROLLO build is a static GitHub Pages web app. A normal browser/PWA cannot open an arbitrary LAN listening server or perform Bonjour/mDNS discovery as a native app can. A one-scan QR invitation that automatically discovers a host and exchanges WebRTC signaling therefore cannot be honestly promised by the current browser-only build.

A pure-browser, no-cloud prototype can exchange WebRTC offer/answer data through a **reciprocal QR handshake** (host QR → guest scans → guest answer QR → host scans). This is not the same as the single-scan flow in the reference image, and QR payload size / iOS camera scanning compatibility must be tested. Do not label it one-scan or production-ready.

To deliver the reference image's true one-scan flow, the product needs one of:
1. A native iOS/Android app (or native wrapper) that can host/discover a local service on the LAN; or
2. A small local companion running on a laptop/mini-PC on the same Wi-Fi, with no public cloud service.

The user has explicitly chosen no cloud, so option 1 is the long-term product direction. The current web app should remain the design/prototype surface until the local connection layer is implemented.

## Screen map

1. Splash / brand intro — ROLLO. mascot, "Life, in film."
2. Home — create a film camera, recent rolls, LIVE WALL shortcut.
3. Camera setup — roll name, frame count, film look, develop preset, PHOTO CHALLENGE.
4. Camera — viewfinder, flash, zoom, shutter, remaining frames, settings drawer. No photo preview after capture.
5. Roll full — film finished, start developing.
6. Developing — selected timer, progress, mascot animation.
7. Reveal — completed roll and developed photographs.
8. Album — GRID / FILM / COLLAGE, roll covers, full-screen viewer, export / ZIP import.
9. LIVE WALL host — create local room, participant count, pause/close controls, collage display.
10. QR join — scan invite, enter display name, clear photo-sharing consent.
11. Connected — green success state, camera ready, leave control.
12. Settings — Wi-Fi-only connection status, flash, filter, develop defaults, notifications, storage, help, about.
13. Permission / failure screens — camera denied, local network denied, incompatible browser, Wi-Fi mismatch, connection interrupted.

## Navigation rules

- Persistent five-item mobile tab bar: HOME / CAMERA / CREATE / ALBUM / LIVE WALL.
- Full-screen camera, developing, reveal, and LIVE WALL views use their own top bars and explicit back/close actions.
- Bottom navigation is hidden while shooting, developing, viewing a photo, or pairing.
- Respect iPhone safe areas, portrait-first layouts, large touch targets, reduced motion, and screen-reader labels.
- All user-facing text is Japanese-first with concise English secondary labels.

## Visual system

- Charcoal #242220, warm cream #F7F0E6, paper #FFF9F0, butter yellow #F2C34F, success green #79A779.
- Camera mascot and hand-drawn sparkle accents are reused consistently.
- Rounded 18–26px cards, warm paper borders, soft shadows, bold friendly typography.
- The reference layout is the source of truth for home, album, settings, QR join, connected, and LIVE WALL.

## Current implementation status

- Cloud room service and its deployment environment variable have been removed.
- UI theme pass is in place across the existing app screens.
- The LIVE WALL browser component is intentionally prevented from calling an external signaling endpoint.
- Direct Wi-Fi-only signaling and the one-scan QR flow are **not implemented yet**. Do not imply that the current published build can exchange photos between devices.
- Next engineering step: choose native iOS/Android wrapper vs local companion, then implement and test LAN discovery + direct WebRTC transport on real devices.


## Browser prototype implementation note (2026-12-24)

A first local-only WebRTC QR handshake helper now exists at `src/localQrWebRtc.ts`.

- Host creates an individual offer QR for each guest.
- Guest scans the offer and creates an answer QR.
- Host scans that answer to complete the direct peer connection.
- `RTCPeerConnection` is configured with an empty ICE server list: no STUN, TURN, hosted signaling, or cloud fallback.
- This is a reciprocal two-QR handshake, not the desired one-scan UX.
- The helper is not yet wired into the LIVE WALL screens and has not been validated on physical devices. QR scanner integration, screen flow, multi-peer transfer integration, and real-device testing remain.
- If the local Wi-Fi blocks peer-to-peer traffic, pairing will fail rather than use the internet.
