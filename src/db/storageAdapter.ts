import type { CatalogPoint, PointsCatalog } from '../types/catalog';
import type {
  BackupData,
  ClinicalSession,
  Patient,
  TherapistProfile,
} from '../types/clinical';
import type { MergeSummary } from './mergeUtils';

/**
 * Interface abstrata de persistência e sincronização (ADR-02 / Seção 4.3 / Seção 9.2).
 * Componentes de tela nunca manipulam arquivos ou IndexedDB diretamente — sempre via adaptadores/stores.
 */
export interface StorageAdapter {
  readonly adapterName: string;
  readonly supportsDirectoryLink: boolean;
  exportCatalogJson(catalog: PointsCatalog): Promise<void>;
  importCatalogJsonFromFile(file: File): Promise<PointsCatalog>;
  exportBackupJson(data: BackupData): Promise<void>;
  importBackupJsonFromFile(file: File): Promise<BackupData>;

  /** File System Access API (PC Chrome/Edge - Pasta Google Drive Desktop) */
  linkLocalDriveDirectory(): Promise<string>;
  unlinkLocalDriveDirectory(): Promise<void>;
  saveAllToLinkedDirectory(backup: BackupData, catalog: PointsCatalog): Promise<string>;
  readBackupFromLinkedDirectory(): Promise<BackupData>;
  saveExportedPngToLinkedDirectory(filename: string, pngBlob: Blob): Promise<string>;
}

export interface CatalogRepository {
  loadOrSeedCatalog(): Promise<PointsCatalog>;
  savePoint(point: CatalogPoint): Promise<string>;
  deletePoint(pointId: string): Promise<string>;
  replaceFullCatalog(catalog: PointsCatalog): Promise<PointsCatalog>;
  resetToFactoryDefault(): Promise<PointsCatalog>;
  updateSchoolName(school: string): Promise<string>;
}

export interface ClinicalRepository {
  loadClinicalSnapshot(): Promise<{
    profile: TherapistProfile;
    patients: Patient[];
    sessions: ClinicalSession[];
    hasPendingChanges: boolean;
    lastBackupAt: string | null;
    linkedFolderName: string | null;
  }>;
  saveProfile(profile: TherapistProfile): Promise<TherapistProfile>;
  upsertPatient(patient: Patient): Promise<Patient>;
  softDeletePatient(patientId: string): Promise<void>;
  upsertSession(session: ClinicalSession): Promise<ClinicalSession>;
  softDeleteSession(sessionId: string): Promise<void>;
  buildFullBackupPayload(): Promise<BackupData>;
  mergeIncomingBackup(incoming: BackupData): Promise<{
    merged: BackupData;
    summary: MergeSummary;
  }>;
  markBackupCompleted(): Promise<string>;
  setPendingChanges(pending: boolean): Promise<void>;
}
