import Dexie, { type EntityTable } from 'dexie';
import type { CatalogPoint } from '../types/catalog';
import type { ClinicalSession, Patient, TherapistProfile } from '../types/clinical';
import type { BrowserFileSystemDirectoryHandle } from '../types/fileSystem';

export interface CatalogMetaRecord {
  id: 'main_catalog_meta';
  schema_version: string;
  updated_at: string;
  school: string;
  reference_ear: 'right';
  aspect_ratio: {
    width: number;
    height: number;
  };
  point_order?: string[];
}

export interface SyncStateRecord {
  id: 'main_sync_state';
  has_pending_changes: boolean;
  last_backup_at: string | null;
  linked_folder_name: string | null;
  directory_handle?: BrowserFileSystemDirectoryHandle | null;
}

export class AuriculoMapDatabase extends Dexie {
  profile!: EntityTable<TherapistProfile, 'id'>;
  catalog_meta!: EntityTable<CatalogMetaRecord, 'id'>;
  catalog_points!: EntityTable<CatalogPoint, 'id'>;
  patients!: EntityTable<Patient, 'id'>;
  sessions!: EntityTable<ClinicalSession, 'id'>;
  sync_state!: EntityTable<SyncStateRecord, 'id'>;

  constructor() {
    super('AuriculoMapDB');

    this.version(1).stores({
      profile: 'id, updated_at',
      catalog_meta: 'id, updated_at',
      catalog_points: 'id, code, name, anatomical_zone, body_system, surface',
      patients: 'id, name, updated_at, deleted_at',
      sessions: 'id, patient_id, is_template, session_date, updated_at, deleted_at',
    });

    this.version(2).stores({
      profile: 'id, updated_at',
      catalog_meta: 'id, updated_at',
      catalog_points: 'id, code, name, anatomical_zone, body_system, surface',
      patients: 'id, name, updated_at, deleted_at',
      sessions: 'id, patient_id, is_template, session_date, updated_at, deleted_at',
      sync_state: 'id',
    });
  }
}

export const db = new AuriculoMapDatabase();
