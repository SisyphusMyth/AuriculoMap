import { create } from 'zustand';
import {
  dexieCatalogRepository,
  dexieClinicalRepository,
  fileSyncAdapter,
} from '../db/fileSyncAdapter';
import { DEFAULT_THERAPIST_PROFILE, type MergeSummary } from '../db/mergeUtils';
import type { CatalogPoint, Coords2D, EarSide, PointsCatalog } from '../types/catalog';
import type {
  ClinicalSession,
  Patient,
  SessionPoint,
  TherapistProfile,
} from '../types/clinical';

function roundCoord3(val: number): number {
  return Number(Math.max(0, Math.min(1, val)).toFixed(3));
}

export function getLocalTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface AppState {
  /** Catálogo Anatômico */
  catalog: PointsCatalog | null;
  catalogPoints: CatalogPoint[];
  isLoadingCatalog: boolean;
  catalogError: string | null;
  lastSavedAt: string | null;

  /** Dados Clínicos Local-First (Dexie.js) */
  isInitialized: boolean;
  therapistProfile: TherapistProfile;
  patients: Patient[];
  sessions: ClinicalSession[];

  /** Status de Backup & Pasta Google Drive */
  hasPendingBackupChanges: boolean;
  lastBackupAt: string | null;
  linkedFolderName: string | null;
  supportsDirectoryLink: boolean;

  /** Inicialização */
  initializeApp: () => Promise<void>;
  loadDefaultCatalog: () => Promise<void>;

  /** Ações do Catálogo */
  upsertCatalogPoint: (point: CatalogPoint) => Promise<void>;
  updateCatalogPointCoords: (pointId: string, coords: Coords2D) => Promise<void>;
  deleteCatalogPoint: (pointId: string) => Promise<void>;
  exportCatalogToFile: () => Promise<void>;
  importCatalogFromFile: (file: File) => Promise<number>;
  resetCatalogToDefault: () => Promise<void>;
  updateCatalogSchool: (school: string) => Promise<void>;

  /** Ações de Pacientes, Sessões e Modelos */
  saveTherapistProfile: (profile: TherapistProfile) => Promise<TherapistProfile>;
  createOrUpdatePatient: (input: {
    id?: string;
    name: string;
    phone?: string;
    notes?: string;
  }) => Promise<Patient>;
  deletePatient: (patientId: string) => Promise<void>;
  saveClinicalSession: (input: {
    id?: string | null;
    patient_id: string | null;
    title: string;
    is_template: boolean;
    session_date: string;
    ear_side: EarSide;
    chief_complaint: string;
    clinical_notes: string;
    points: SessionPoint[];
  }) => Promise<ClinicalSession>;
  duplicateSession: (
    sessionId: string,
    options?: { invertEar?: boolean }
  ) => Promise<ClinicalSession | null>;
  saveProtocolAsTemplate: (input: {
    title: string;
    ear_side: EarSide;
    chief_complaint: string;
    clinical_notes: string;
    points: SessionPoint[];
  }) => Promise<ClinicalSession>;
  deleteSession: (sessionId: string) => Promise<void>;

  /** Ações de Backup, Merge Inteligente e Pasta Vinculada (Google Drive Desktop) */
  exportClinicalBackupJson: () => Promise<void>;
  importAndMergeBackupJson: (file: File) => Promise<MergeSummary>;
  linkDriveDirectory: () => Promise<string>;
  unlinkDriveDirectory: () => Promise<void>;
  quickSaveToLinkedDirectory: () => Promise<string>;
  syncFromLinkedDirectory: () => Promise<MergeSummary>;
  saveExportPngToDriveFolder: (filename: string, pngBlob: Blob) => Promise<string>;
  setHasPendingBackupChanges: (pending: boolean) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  catalog: null,
  catalogPoints: [],
  isLoadingCatalog: false,
  catalogError: null,
  lastSavedAt: null,

  isInitialized: false,
  therapistProfile: { ...DEFAULT_THERAPIST_PROFILE },
  patients: [],
  sessions: [],

  hasPendingBackupChanges: false,
  lastBackupAt: null,
  linkedFolderName: null,
  supportsDirectoryLink: fileSyncAdapter.supportsDirectoryLink,

  initializeApp: async () => {
    if (get().isInitialized) return;
    await get().loadDefaultCatalog();

    const clinical = await dexieClinicalRepository.loadClinicalSnapshot();
    set({
      isInitialized: true,
      therapistProfile: clinical.profile,
      patients: clinical.patients,
      sessions: clinical.sessions,
      hasPendingBackupChanges: clinical.hasPendingChanges,
      lastBackupAt: clinical.lastBackupAt,
      linkedFolderName: clinical.linkedFolderName,
    });
  },

  loadDefaultCatalog: async () => {
    if (get().catalog || get().isLoadingCatalog) return;
    set({ isLoadingCatalog: true, catalogError: null });

    try {
      const loaded = await dexieCatalogRepository.loadOrSeedCatalog();
      set({
        catalog: loaded,
        catalogPoints: loaded.points,
        isLoadingCatalog: false,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro desconhecido ao carregar catálogo.';
      set({ catalogError: message, isLoadingCatalog: false });
    }
  },

  upsertCatalogPoint: async (point) => {
    const cleanPoint: CatalogPoint = {
      ...point,
      coords_2d: {
        x: roundCoord3(point.coords_2d.x),
        y: roundCoord3(point.coords_2d.y),
      },
    };

    const currentPoints = get().catalogPoints;
    const exists = currentPoints.some((p) => p.id === cleanPoint.id);
    const nextPoints = exists
      ? currentPoints.map((p) => (p.id === cleanPoint.id ? cleanPoint : p))
      : [...currentPoints, cleanPoint];

    const updatedAt = await dexieCatalogRepository.savePoint(cleanPoint);
    const currentCatalog = get().catalog;

    set({
      catalogPoints: nextPoints,
      catalog: currentCatalog
        ? { ...currentCatalog, updated_at: updatedAt, points: nextPoints }
        : null,
      lastSavedAt: updatedAt,
      hasPendingBackupChanges: true,
    });
  },

  updateCatalogPointCoords: async (pointId, coords) => {
    const target = get().catalogPoints.find((p) => p.id === pointId);
    if (!target) return;

    await get().upsertCatalogPoint({
      ...target,
      coords_2d: {
        x: roundCoord3(coords.x),
        y: roundCoord3(coords.y),
      },
    });
  },

  deleteCatalogPoint: async (pointId) => {
    const nextPoints = get().catalogPoints.filter((p) => p.id !== pointId);
    const updatedAt = await dexieCatalogRepository.deletePoint(pointId);
    const currentCatalog = get().catalog;

    set({
      catalogPoints: nextPoints,
      catalog: currentCatalog
        ? { ...currentCatalog, updated_at: updatedAt, points: nextPoints }
        : null,
      lastSavedAt: updatedAt,
      hasPendingBackupChanges: true,
    });
  },

  exportCatalogToFile: async () => {
    const { catalog, catalogPoints } = get();
    const payload: PointsCatalog = catalog
      ? { ...catalog, points: catalogPoints }
      : {
          schema_version: '1.0.0',
          updated_at: new Date().toISOString(),
          school: 'Padrão Consultório',
          reference_ear: 'right',
          aspect_ratio: { width: 1000, height: 1400 },
          points: catalogPoints,
        };

    await fileSyncAdapter.exportCatalogJson(payload);
  },

  importCatalogFromFile: async (file) => {
    const parsed = await fileSyncAdapter.importCatalogJsonFromFile(file);
    const saved = await dexieCatalogRepository.replaceFullCatalog(parsed);
    set({
      catalog: saved,
      catalogPoints: saved.points,
      lastSavedAt: saved.updated_at,
    });
    return saved.points.length;
  },

  resetCatalogToDefault: async () => {
    const restored = await dexieCatalogRepository.resetToFactoryDefault();
    set({
      catalog: restored,
      catalogPoints: restored.points,
      lastSavedAt: restored.updated_at,
    });
  },

  updateCatalogSchool: async (school) => {
    const updatedAt = await dexieCatalogRepository.updateSchoolName(school);
    const currentCatalog = get().catalog;
    if (currentCatalog) {
      set({
        catalog: {
          ...currentCatalog,
          school: school.trim() || 'Padrão Consultório',
          updated_at: updatedAt,
        },
        lastSavedAt: updatedAt,
      });
    }
  },

  saveTherapistProfile: async (profile) => {
    const saved = await dexieClinicalRepository.saveProfile(profile);
    set({
      therapistProfile: saved,
      hasPendingBackupChanges: true,
    });
    return saved;
  },

  createOrUpdatePatient: async ({ id, name, phone, notes }) => {
    const existing = id ? get().patients.find((p) => p.id === id) : undefined;
    const now = new Date().toISOString();

    const record: Patient = {
      id: existing?.id ?? crypto.randomUUID(),
      name: name.trim(),
      phone: (phone ?? existing?.phone ?? '').trim(),
      notes: (notes ?? existing?.notes ?? '').trim(),
      created_at: existing?.created_at ?? now,
      updated_at: now,
      deleted_at: null,
    };

    const saved = await dexieClinicalRepository.upsertPatient(record);
    const nextPatients = existing
      ? get().patients.map((p) => (p.id === saved.id ? saved : p))
      : [...get().patients, saved];

    nextPatients.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    set({
      patients: nextPatients,
      hasPendingBackupChanges: true,
    });

    return saved;
  },

  deletePatient: async (patientId) => {
    await dexieClinicalRepository.softDeletePatient(patientId);
    set((state) => ({
      patients: state.patients.filter((p) => p.id !== patientId),
      sessions: state.sessions.filter(
        (s) => s.is_template || s.patient_id !== patientId
      ),
      hasPendingBackupChanges: true,
    }));
  },

  saveClinicalSession: async (input) => {
    const existing = input.id
      ? get().sessions.find((s) => s.id === input.id)
      : undefined;
    const now = new Date().toISOString();

    const record: ClinicalSession = {
      id: existing?.id ?? crypto.randomUUID(),
      patient_id: input.is_template ? null : input.patient_id,
      title: input.title.trim() || 'Sessão de Auriculoterapia',
      is_template: input.is_template,
      session_date: input.session_date || getLocalTodayIsoDate(),
      ear_side: input.ear_side,
      chief_complaint: input.chief_complaint.trim(),
      clinical_notes: input.clinical_notes.trim(),
      points: input.points.map((pt) => ({
        ...pt,
        coords_2d: { ...pt.coords_2d },
      })),
      created_at: existing?.created_at ?? now,
      updated_at: now,
      deleted_at: null,
    };

    const saved = await dexieClinicalRepository.upsertSession(record);
    const nextSessions = existing
      ? get().sessions.map((s) => (s.id === saved.id ? saved : s))
      : [saved, ...get().sessions];

    nextSessions.sort((a, b) => {
      const byDate = b.session_date.localeCompare(a.session_date);
      if (byDate !== 0) return byDate;
      return b.updated_at.localeCompare(a.updated_at);
    });

    set({
      sessions: nextSessions,
      hasPendingBackupChanges: true,
    });

    return saved;
  },

  duplicateSession: async (sessionId, options) => {
    const source = get().sessions.find((s) => s.id === sessionId);
    if (!source) return null;

    const invertEar = Boolean(options?.invertEar);
    const nextEarSide: EarSide = invertEar
      ? source.ear_side === 'right'
        ? 'left'
        : 'right'
      : source.ear_side;

    const sideLabel = nextEarSide === 'right' ? 'Orelha Direita' : 'Orelha Esquerda';
    const baseTitle = source.title.replace(/\s*\(Orelha (Direita|Esquerda)\)\s*$/i, '');
    const newTitle = invertEar
      ? `${baseTitle} (${sideLabel})`
      : `${baseTitle} (Cópia)`;

    return get().saveClinicalSession({
      id: null,
      patient_id: source.patient_id,
      title: newTitle,
      is_template: source.is_template,
      session_date: getLocalTodayIsoDate(),
      ear_side: nextEarSide,
      chief_complaint: source.chief_complaint,
      clinical_notes: source.clinical_notes,
      points: source.points.map((pt) => ({
        ...pt,
        coords_2d: { ...pt.coords_2d },
      })),
    });
  },

  saveProtocolAsTemplate: async (input) => {
    return get().saveClinicalSession({
      id: null,
      patient_id: null,
      title: input.title.trim() || 'Novo Protocolo Modelo',
      is_template: true,
      session_date: getLocalTodayIsoDate(),
      ear_side: input.ear_side,
      chief_complaint: input.chief_complaint,
      clinical_notes: input.clinical_notes,
      points: input.points,
    });
  },

  deleteSession: async (sessionId) => {
    await dexieClinicalRepository.softDeleteSession(sessionId);
    set((state) => ({
      sessions: state.sessions.filter((s) => s.id !== sessionId),
      hasPendingBackupChanges: true,
    }));
  },

  exportClinicalBackupJson: async () => {
    const payload = await dexieClinicalRepository.buildFullBackupPayload();
    await fileSyncAdapter.exportBackupJson(payload);
    const completedAt = await dexieClinicalRepository.markBackupCompleted();
    set({
      hasPendingBackupChanges: false,
      lastBackupAt: completedAt,
    });
  },

  importAndMergeBackupJson: async (file) => {
    const incoming = await fileSyncAdapter.importBackupJsonFromFile(file);
    const { summary } = await dexieClinicalRepository.mergeIncomingBackup(incoming);
    const refreshed = await dexieClinicalRepository.loadClinicalSnapshot();

    set({
      therapistProfile: refreshed.profile,
      patients: refreshed.patients,
      sessions: refreshed.sessions,
      hasPendingBackupChanges: refreshed.hasPendingChanges,
      lastBackupAt: refreshed.lastBackupAt,
      linkedFolderName: refreshed.linkedFolderName,
    });

    return summary;
  },

  linkDriveDirectory: async () => {
    const folderName = await fileSyncAdapter.linkLocalDriveDirectory();
    set({ linkedFolderName: folderName });
    return folderName;
  },

  unlinkDriveDirectory: async () => {
    await fileSyncAdapter.unlinkLocalDriveDirectory();
    set({ linkedFolderName: null });
  },

  quickSaveToLinkedDirectory: async () => {
    const backup = await dexieClinicalRepository.buildFullBackupPayload();
    const { catalog, catalogPoints } = get();
    const catalogPayload: PointsCatalog = catalog
      ? { ...catalog, points: catalogPoints }
      : {
          schema_version: '1.0.0',
          updated_at: new Date().toISOString(),
          school: 'Padrão Consultório',
          reference_ear: 'right',
          aspect_ratio: { width: 1000, height: 1400 },
          points: catalogPoints,
        };

    const savedAt = await fileSyncAdapter.saveAllToLinkedDirectory(
      backup,
      catalogPayload
    );

    set({
      hasPendingBackupChanges: false,
      lastBackupAt: savedAt,
    });

    return savedAt;
  },

  syncFromLinkedDirectory: async () => {
    const incoming = await fileSyncAdapter.readBackupFromLinkedDirectory();
    const { summary } = await dexieClinicalRepository.mergeIncomingBackup(incoming);
    const refreshed = await dexieClinicalRepository.loadClinicalSnapshot();

    set({
      therapistProfile: refreshed.profile,
      patients: refreshed.patients,
      sessions: refreshed.sessions,
    });

    return summary;
  },

  saveExportPngToDriveFolder: async (filename, pngBlob) => {
    return fileSyncAdapter.saveExportedPngToLinkedDirectory(filename, pngBlob);
  },

  setHasPendingBackupChanges: (pending) => {
    void dexieClinicalRepository.setPendingChanges(pending);
    set({ hasPendingBackupChanges: pending });
  },
}));
