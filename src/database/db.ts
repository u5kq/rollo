import Dexie, { type EntityTable } from 'dexie'

export type FilterId = 'GOLD' | 'SOFT' | 'CLASSIC' | 'FLASH'
export type DevelopPresetId = 'QUICK' | 'SHORT' | 'STANDARD' | 'SLOW' | 'CLASSIC'

export interface CameraRecord {
  id: string
  name: string
  frameLimit: number
  defaultFilter: FilterId
  developPreset: DevelopPresetId
  challengeEnabled: boolean
  challengeSharedThemes?: string[]
  challengePersonalThemes?: string[]
  liveWallEnabled: boolean
  createdAt: string
  developStartedAt?: string
  developedAt?: string
}

export interface PhotoRecord {
  id: string
  cameraId: string
  capturedAt: string
  filter: FilterId
  grainLevel?: number
  dateStamp?: boolean
  flashEnabled?: boolean
  challengeTheme?: string
  image: Blob
  sourceCameraId?: string
  sourceCameraName?: string
}

class RolloDatabase extends Dexie {
  cameras!: EntityTable<CameraRecord, 'id'>
  photos!: EntityTable<PhotoRecord, 'id'>

  constructor() {
    super('rollo-local')
    this.version(1).stores({
      cameras: 'id, createdAt, name',
    })
    this.version(2).stores({
      cameras: 'id, createdAt, name',
      photos: 'id, cameraId, capturedAt',
    })
    this.version(3).stores({
      cameras: 'id, createdAt, name, developStartedAt, developedAt',
      photos: 'id, cameraId, capturedAt',
    })
  }
}

export const db = new RolloDatabase()
