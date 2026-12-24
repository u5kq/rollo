# ROLLO Album Export Format

## Package
A developed camera roll can be exported as a ZIP archive.

```text
rollo-<camera-name>-album.zip
├── manifest.json
├── README.txt
└── photos/
    ├── frame-001.jpg
    ├── frame-002.jpg
    └── ...
```

## Manifest
- `format`: `ROLLO_ALBUM`
- `formatVersion`: `1`
- `exportedAt`: ISO-8601 export timestamp
- `camera`: camera identity, name, frame limit, default filter, development preset, and lifecycle timestamps
- `photos`: ordered list of photo records

Each photo record includes:
- `id`: stable photo identifier
- `file`: path to the image inside the archive
- `frame`: 1-based frame number in export order
- `capturedAt`: ISO-8601 capture timestamp
- `filter`: filter identifier used at capture
- `sourceCameraId` / `sourceCameraName`: optional original camera identity for photos combined from multiple rolls
- `mimeType` and `size`: image metadata

## Compatibility notes
- The archive contains the developed photos stored on the exporting device and their available metadata.
- Export order is chronological by capture time.
- This format is intended as a portable foundation for future ROLLO import and multi-device album exchange.
- Version 1 does not include camera-member identities, PHOTO CHALLENGE assignments, or LIVE WALL history.
- Export does not delete or modify the local camera roll.

## Multi-roll albums
Multiple developed ZIP packages can be combined into a new local album. The merged album keeps each photo ID and records the source camera name and ID, so the original roll remains identifiable. Duplicate photo IDs are included only once. The merged album can be exported again with this source information preserved.
