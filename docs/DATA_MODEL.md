# ROLLO Data Model (Draft)

IDs should be stable UUIDs. Timestamps should be ISO 8601 UTC values. This is a conceptual model; schema migrations will be added with implementation.

## Camera
- id
- name
- createdAt
- ownerMemberId
- frameLimitPerMember
- defaultFilterId
- defaultDevelopPresetId
- challengeEnabled
- liveWallEnabled
- status

## Member
- id
- cameraId
- displayName
- role (OWNER or MEMBER)
- deviceLocalId

## Exposure
- id (Photo ID)
- cameraId
- memberId
- frameIndex
- capturedAt
- filterId
- filterVersion
- grainLevel
- dateStampEnabled
- originalBlobKey
- renderedBlobKey
- normalAlbumState (LOCKED or UNLOCKED)
- liveWallPublicationState

## Development
- cameraId
- presetId
- startedAt
- scheduledCompletionAt
- status (NOT_STARTED, DEVELOPING, COMPLETED)

## ChallengeTheme
- id
- cameraId
- scope (SHARED or MEMBER)
- memberId (nullable for shared)
- title
- description
- createdBy
- createdAt
- updatedAt

## Photo package
A package should include a versioned manifest, camera metadata, member metadata, exposure metadata, and image blobs. Include checksums and validate all entries on import. Never rely on filenames as unique identifiers.

## Storage rules
- Store image blobs in IndexedDB, not LocalStorage.
- Persist the image before decrementing the frame counter.
- Use Photo ID for idempotent import.
- Preserve original capture metadata and rendering version.
- Provide export/restore because browser storage is not a permanent backup.
