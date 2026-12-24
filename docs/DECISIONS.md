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

## Open decisions
1. Final master-album ownership and distribution.
2. LIVE WALL retention/deletion after stopping.
3. PHOTO CHALLENGE main-theme switching behavior.
4. Whether a photo can be associated with multiple themes.
5. Challenge completion/progress semantics.
6. Whether members can edit their own themes after owner assignment.
7. Final development preset durations.
8. Device-specific flash support and fallback behavior.
