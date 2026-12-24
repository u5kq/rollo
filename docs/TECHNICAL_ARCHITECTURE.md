# ROLLO Technical Architecture

## 1. Prototype architecture

Recommended prototype stack:

- Vite
- TypeScript
- React
- IndexedDB (Dexie is a candidate wrapper)
- Canvas API for image rendering
- MediaDevices API for camera access
- Service Worker + Web App Manifest for PWA behavior
- WebRTC DataChannel as an investigated transport for LIVE WALL

Keep domain logic independent of React and browser-specific UI components so a future hosted backend can be added without rewriting the product model.

## 2. Logical modules

- `camera`: permission, preview stream, capture lifecycle.
- `film`: camera configuration, exposure counter, immutable exposure records.
- `filters`: original ROLLO rendering pipeline and versioned looks.
- `developing`: persisted start/end timestamps and lock state.
- `album`: reveal, sorting, export/import.
- `connection`: camera configuration and participant package exchange.
- `live-wall`: pairing, transport, receive queue, layout renderer.
- `challenge`: themes and associations.
- `storage`: IndexedDB repositories, quota handling, backup/restore.

## 3. Storage model

Use IndexedDB for images and structured records. LocalStorage should be limited to small preferences and non-critical UI state.

Persist:
- Camera/project metadata.
- Participant/device-local identity.
- Exposure metadata.
- Original and rendered image blobs.
- Development state.
- Challenge configuration.
- Import/export manifests.

Browser storage is not a guaranteed permanent archive. Explain this to users and provide explicit export/restore workflows. Handle quota errors and interrupted writes.

## 4. Capture transaction

The exposure counter must only decrease after the original photo and required metadata have been committed successfully.

Recommended state machine:

`READY → CAPTURING → PERSISTING → CAPTURED`

On failure:

`PERSISTING → ERROR → RETRY_OR_CANCEL`

Do not transition to CAPTURED or decrement the counter if persistence fails. Use a unique Photo ID generated at capture time for idempotent imports.

## 5. Development timer

Store absolute timestamps:
- `startedAt`
- `scheduledCompletionAt`
- `presetId`
- `status`

Derive remaining time from the current clock on app resume. A local-only timer is not tamper-proof and cannot send reliable server notifications while the app is closed.

## 6. PWA constraints

- Camera APIs require a secure context and permission.
- iOS background execution and notification behavior are constrained.
- Service Worker caches the application shell; it is not a substitute for photo backup.
- Test installed PWA and Safari browser behavior separately.
- Provide clear permission-denied and unsupported-device states.

## 7. LIVE WALL transport investigation

WebRTC DataChannel can carry binary photo data, but WebRTC does not define the signaling mechanism. A connection requires offer/answer and ICE candidate exchange.

Prototype sequence:
1. Display device creates a room session.
2. Peers exchange connection descriptions using an explicit pairing mechanism.
3. ICE connectivity is established.
4. Photos are transferred in bounded chunks with IDs, checksums, and acknowledgements.
5. Display device stores received images and renders them in the chosen layout.

A QR-only signaling experiment may be cumbersome because connection descriptions/candidates can be large and change during negotiation. Multi-peer pairing and reconnect are additional complexity. STUN may be required; some networks require TURN relay. Same Wi-Fi does not guarantee peer reachability (client isolation and network policy can block it).

Do not promise universal connectivity until tested. A small hosted signaling service may ultimately be the practical production solution.

## 8. Security and privacy

- Request camera access only when needed.
- Explain when photos remain local and when they are transmitted.
- LIVE WALL requires explicit opt-in and clear display destination.
- Avoid embedding private photos in shareable configuration QR codes.
- Treat pairing codes and session tokens as secrets; expire them where possible.
- Validate imported package structure, file sizes, MIME types, and checksums.
- Do not execute imported content.
- Provide deletion and export controls.

## 9. Testing matrix

Test at minimum:
- iPhone Safari browser.
- iPhone installed PWA.
- iPad Safari and installed PWA.
- Desktop Chrome/Safari as available.
- Camera permission granted/denied/revoked.
- Reload during capture/development.
- Low storage/quota failure.
- Interrupted import/export.
- Two devices on same Wi-Fi, then different network conditions for LIVE WALL.

## 10. Hosting note

GitHub Pages is static hosting and cannot run the application backend or signaling server. Use it only for an appropriate prototype/demo workflow and verify GitHub's current terms before any commercial use. Production may require a suitable static host plus API, database, object storage, and signaling/relay services.
