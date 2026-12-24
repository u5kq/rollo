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
  liveWallEnabled: boolean
  createdAt: string
}

class RolloDatabase extends Dexie {
  cameras!: EntityTable<CameraRecord, 'id'>
  constructor() {
    super('rollo-local')
    this.version(1).stores({ cameras: 'id, createdAt, name' })
  }
}

export const db = new RolloDatabase()
