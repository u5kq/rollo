# ROLLO LIVE WALL

## Product behavior
LIVE WALL is an explicit opt-in destination where a captured photo is displayed immediately. This is the deliberate exception to the normal album lock.

The photographer's normal shooting screen still does not preview the captured image. Participants must be told before joining that LIVE WALL images are visible immediately.

## Layouts
- COLLAGE: freeform scrapbook-like overlapping layout.
- GRID: uniform ordered grid.
- FILM: continuous film-strip layout.

## Initial target
A display device (Mac, PC, or iPad browser) opens LIVE WALL and can be mirrored to a projector or television. The projector itself does not need to run ROLLO.

## Prototype investigation
Investigate WebRTC DataChannel for peer-to-peer transfer. GitHub Pages cannot host signaling logic. An explicit offer/answer exchange can be explored for a small two-device prototype, but QR payload size, ICE candidate gathering, multiple peers, and reconnect behavior are risks.

## Transfer protocol requirements
- Unique Photo ID.
- Chunk large images into bounded messages.
- Include transfer ID, byte length, MIME type, and checksum.
- Acknowledge successful receipt.
- Retry failed transfers without duplicating the photo.
- Apply backpressure; do not flood the DataChannel.
- Show connection and send status.
- Stop sending immediately when LIVE WALL is stopped.

## Privacy and retention
- Explain the selected display destination before enabling.
- Do not include photos in the camera invite QR.
- Decide whether received photos are temporary or retained after LIVE WALL stops.
- Provide a clear way to clear the display session.
- Never silently publish a photo to LIVE WALL when the feature is disabled.

## Open technical questions
- Does manual QR signaling work reliably on target iOS browsers?
- Is an external STUN service required for target networks?
- How often is TURN relay required?
- How should multiple senders pair and reconnect?
- What is the maximum practical image size and concurrent transfer count?

## Acceptance gate
Do not label LIVE WALL production-ready until tested with multiple iPhones/iPads and desktop display devices across realistic home Wi-Fi configurations, including client isolation and reconnect scenarios.
