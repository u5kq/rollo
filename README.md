# ROLLO.

**Life, in film.**  
A digital disposable-camera experience by folio.

ROLLO turns taking photos into a shared experience: create a camera, invite people, shoot a limited number of frames, wait for development, then reveal the memories together.

## Product principles

- **Nostalgia** — evoke the anticipation and tactile ritual of disposable film cameras.
- **Simplicity** — make the camera immediately understandable.
- **Joy** — make shooting, waiting, revealing, and sharing enjoyable.
- **Privacy by design** — explain clearly when photos are locked, locally stored, or sent to a LIVE WALL.

## Core experience: ACD

- **A — Disposable Camera:** limited frames, no retakes, no post-shot preview in the normal camera flow.
- **C — Connection:** friends contribute from their own devices; photos can be collected later.
- **D — Developing:** photos remain locked in the normal album until development completes.

Flow: CREATE → CONNECT → SHOOT → COLLECT → DEVELOP → REVEAL → SHARE.

## Brand

| Token | Value |
|---|---|
| ROLLO CREAM | `#F4EBDD` |
| FILM ORANGE | `#D98A45` |
| DARK BROWN | `#79543D` |
| DEEP INK | `#29231F` |

Wordmark direction: soft lowercase typography (`rollo`).  
Tagline: **Life, in film.**  
Developer: **folio.**

## Product status

This repository is the project workspace. Product decisions and implementation status are tracked separately; a documented concept is not considered implemented until tested.

## Initial technical direction

The first prototype is a browser-based PWA:

- Vite + TypeScript + React
- IndexedDB for local photo and camera data
- Canvas API for original ROLLO looks and image rendering
- MediaDevices API for camera access
- Service Worker for app-shell caching
- WebRTC investigation for same-network LIVE WALL

Important constraints:

- Browser camera access requires a secure context (HTTPS) and user permission.
- GitHub Pages is static hosting; it does not provide an application server, database, or WebRTC signaling service.
- Peer-to-peer connectivity is not guaranteed on every network. STUN/TURN or a signaling service may be needed.
- Browser storage can be cleared or quota-limited. Export and restore are essential.
- GitHub Pages should be treated as a prototype/demo host; confirm its current terms and choose suitable production hosting before commercial operation.

## Documentation

- [Product specification](docs/PRODUCT_SPEC.md)
- [Brand guidelines](docs/BRAND_GUIDELINES.md)
- [UX flow](docs/UX_FLOW.md)
- [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [Data model](docs/DATA_MODEL.md)
- [LIVE WALL investigation](docs/LIVE_WALL.md)
- [Decision log](docs/DECISIONS.md)

## Development

Implementation setup will be added with the first application scaffold. Until then, this repository contains the product and engineering baseline.
