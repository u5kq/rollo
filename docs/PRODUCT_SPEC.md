# ROLLO Product Specification

## 1. Vision

ROLLO is a digital disposable camera, not simply a retro filter app. Its defining ritual is **shoot → wait → reveal → remember**.

## 2. Core principles

1. Nostalgia without making the interface difficult.
2. Simplicity: one obvious primary action at each stage.
3. Joy: anticipation is part of the product.
4. Consent and clarity: distinguish normal album privacy from LIVE WALL publication.
5. Reliability: never silently consume a frame when photo persistence fails.

## 3. Core ACD experience

### A — Disposable Camera
- A camera has a configured frame allowance.
- Retakes are disabled in the intended disposable-camera mode.
- After capture, the normal shooting device shows only a captured-frame state, not the photo.
- Remaining frames and capture metadata remain visible.
- Camera default filter is configured at creation; a shooter may override the filter for one shot.
- Per-shot grain and date stamp settings are stored with that photo.

### C — Connection
- Initial collaboration model: every participant shoots independently on their own device.
- Each participant has their own frame counter.
- Camera configuration can be shared using a QR code or configuration file.
- Photo packages are imported later; Photo IDs prevent duplicate imports.
- No account is required for the prototype.

### D — Developing
- Development duration is selected from presets.
- Proposed presets (not final): 15 minutes, 1 hour, 3 hours, 12 hours, 24 hours.
- Normal album photos remain locked until development completes.
- Development state is restored from persisted timestamps after reload/restart.
- Local-only timers cannot guarantee tamper-proof time or server-side completion.

## 4. Photo pipeline

1. Request camera permission.
2. Capture a frame.
3. Persist the original image and metadata transactionally.
4. Only after successful persistence, consume one frame.
5. Render the selected ROLLO look and persist the rendered result.
6. Show a captured-frame indicator without previewing the image.
7. If LIVE WALL is enabled, separately ask/confirm publication and send to the selected display endpoint.

A failed save must not consume a frame. Avoid keeping the only copy of a photo in volatile memory.

## 5. Initial filters

- GOLD — warm light and gentle contrast.
- SOFT — muted tones and gentle shadows.
- CLASSIC — natural color and subtle grain.
- FLASH — stronger contrast for night/snapshot aesthetics.

These are original ROLLO looks; do not claim exact reproduction of a commercial film stock.

Camera default and per-shot override coexist. Per-shot changes affect only that exposure and never retroactively alter previous photos.

## 6. Capture finish settings

- Grain: 0–100, with filter-specific recommended defaults.
- Date stamp: per-shot ON/OFF; initial default OFF.
- Suggested date format: YY MM DD.
- Persist filter ID/version, grain, date-stamp choice, capture time, original image, and rendered image.

## 7. Normal album vs LIVE WALL

### Normal album
- Locked until development completes.
- No preview on the shooting device before development.
- Reveal experience unlocks the album after development.

### LIVE WALL
- Explicit opt-in.
- Photos are published to the selected display immediately after capture.
- Participants must be told before joining that LIVE WALL photos appear immediately.
- LIVE WALL is a deliberate exception to the normal album lock; it does not enable preview in the shooter's normal camera UI.
- Stop prevents new sends. Retention/deletion behavior on the display is still undecided.

## 8. LIVE WALL layouts

- COLLAGE — freeform overlapping scrapbook composition.
- GRID — ordered uniform grid.
- FILM — continuous film-strip presentation.

All three layouts are required in the product concept. Initial implementation feasibility must be validated separately.

## 9. PHOTO CHALLENGE (optional)

- Enabled/disabled per camera.
- Shared themes plus individual themes.
- Up to three individual themes per member.
- Owner can set themes for members; members can set their own themes.
- Shooting UI shows one main theme and up to two smaller secondary themes.
- Challenge is inspiration, not a mandatory completion gate.
- No automatic image-content recognition in the initial version.
- Theme-to-photo association and completion semantics remain open decisions.

### PHOTO CHALLENGE — 初期設定画面

- カメラ作成時にON/OFFを選択できる。
- ONの場合、全員共通テーマをテーマライブラリから複数選択できる。
- 作成者本人の個人テーマを最大3つまで自由入力できる。
- テーマ設定はカメラ情報として端末内に保存し、アルバムZIPにも含める。
- OFFの場合はテーマ設定を保存しない。
- 現段階では撮影画面へのテーマ表示、テーマと写真の紐付け、達成判定は未実装。メインテーマ切替方法など未決定事項を確定してから追加する。

## 10. Candidate companion features

- FILM JOURNAL — event, date, members, and camera history.
- GROUP SHUTTER — coordinated countdown for group moments.
- MEMORY NOTES — optional short notes attached to an exposure.
- PHOTO STRIP — export several images as a film-style strip.
- TIME CAPSULE — schedule a future revisit to an album.
- MEMORY GUESTBOOK — post-development member comments.
- FILM ARCHIVE — searchable collection of past cameras.

These are proposals, not committed MVP scope.

## 11. MVP acceptance criteria

- User can create a local camera and set a frame limit.
- User can grant camera permission and capture a photo.
- Photo and metadata persist before frame count decreases.
- Normal camera UI does not reveal the captured image before development.
- User can reload and recover camera state and saved exposures.
- User can select a development preset and see remaining time.
- On completion, album photos become viewable.
- User can export and re-import a complete camera package without duplicate photos.
- LIVE WALL is not declared supported until tested across the target iOS/browser/network matrix.

## 12. Open product decisions

- Final master-album ownership/distribution model.
- LIVE WALL display retention and deletion after stopping.
- PHOTO CHALLENGE main-theme switching interaction.
- Challenge completion model and theme-to-photo cardinality.
- Final development preset durations.
- Exact flash behavior and device support.
