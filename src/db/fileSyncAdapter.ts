import type {
  AnatomicalZone,
  BodySystem,
  CatalogPoint,
  PointsCatalog,
  PointSurface,
} from '../types/catalog';
import type {
  BackupData,
  ClinicalSession,
  Patient,
  TherapistProfile,
} from '../types/clinical';
import type { BrowserFileSystemDirectoryHandle } from '../types/fileSystem';
import { publicAsset } from '../utils/assets';
import { db, type CatalogMetaRecord, type SyncStateRecord } from './database';
import {
  DEFAULT_THERAPIST_PROFILE,
  mergeBackupData,
  validateAndNormalizeBackupData,
} from './mergeUtils';
import type {
  CatalogRepository,
  ClinicalRepository,
  StorageAdapter,
} from './storageAdapter';

function round3(value: number): number {
  const clamped = Math.max(0, Math.min(1, value));
  return Number(clamped.toFixed(3));
}

function downloadJsonBlob(filename: string, payload: unknown): void {
  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function writeTextFileToDirectory(
  dirHandle: BrowserFileSystemDirectoryHandle,
  filename: string,
  content: string
): Promise<void> {
  const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

async function ensureDirectoryPermission(
  dirHandle: BrowserFileSystemDirectoryHandle,
  mode: 'read' | 'readwrite'
): Promise<void> {
  if (dirHandle.queryPermission) {
    const current = await dirHandle.queryPermission({ mode });
    if (current === 'granted') return;
  }
  if (dirHandle.requestPermission) {
    const requested = await dirHandle.requestPermission({ mode });
    if (requested === 'granted') return;
  }
  throw new Error(
    'Permissão de acesso à pasta local negada pelo navegador. Clique novamente para autorizar.'
  );
}

async function getOrInitSyncState(): Promise<SyncStateRecord> {
  const existing = await db.sync_state.get('main_sync_state');
  if (existing) return existing;

  const initial: SyncStateRecord = {
    id: 'main_sync_state',
    has_pending_changes: false,
    last_backup_at: null,
    linked_folder_name: null,
    directory_handle: null,
  };
  await db.sync_state.put(initial);
  return initial;
}

/**
 * Protocolos Modelo iniciais com UUIDs determinísticos e data base fixa
 * para nunca duplicarem ao mesclar backups entre PC e Celular.
 */
const STARTER_PROTOCOL_TEMPLATES: ClinicalSession[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    patient_id: null,
    title: 'Protocolo Ansiedade & Insônia',
    is_template: true,
    session_date: '2026-01-01',
    ear_side: 'right',
    chief_complaint: 'Ansiedade, agitação mental e dificuldade para dormir',
    clinical_notes: 'Tríade calmante com reforço autonômico e ponto específico do lóbulo.',
    points: [
      {
        point_id: 'shen_men',
        label: 'Shen Men',
        surface: 'anterior',
        coords_2d: { x: 0.505, y: 0.294 },
        stimulus_type: 'esfera_ouro',
        note: 'Ponto de abertura',
        preferred_label_side: 'right',
      },
      {
        point_id: 'coracao',
        label: 'Coração',
        surface: 'anterior',
        coords_2d: { x: 0.498, y: 0.577 },
        stimulus_type: 'semente',
        note: 'Acalmar o Shen',
        preferred_label_side: 'right',
      },
      {
        point_id: 'subcortex',
        label: 'Subcórtex',
        surface: 'internal',
        coords_2d: { x: 0.565, y: 0.694 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'right',
      },
      {
        point_id: 'simpatico',
        label: 'Simpático (SNV)',
        surface: 'internal',
        coords_2d: { x: 0.604, y: 0.323 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'right',
      },
      {
        point_id: 'ansiedade',
        label: 'Ansiedade (Neurastenia)',
        surface: 'anterior',
        coords_2d: { x: 0.658, y: 0.82 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'right',
      },
    ],
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    patient_id: null,
    title: 'Protocolo Enxaqueca & Tensão Cervical',
    is_template: true,
    session_date: '2026-01-01',
    ear_side: 'right',
    chief_complaint: 'Cefaleia tensional / enxaqueca e rigidez em pescoço e trapézio',
    clinical_notes: 'Associação analgésica (Shen Men + Tálamo) com Fígado e pontos locais.',
    points: [
      {
        point_id: 'shen_men',
        label: 'Shen Men',
        surface: 'anterior',
        coords_2d: { x: 0.505, y: 0.294 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'right',
      },
      {
        point_id: 'talamo',
        label: 'Tálamo',
        surface: 'internal',
        coords_2d: { x: 0.508, y: 0.691 },
        stimulus_type: 'semente',
        note: 'Analgesia central',
        preferred_label_side: 'left',
      },
      {
        point_id: 'figado',
        label: 'Fígado',
        surface: 'anterior',
        coords_2d: { x: 0.388, y: 0.459 },
        stimulus_type: 'semente',
        note: 'Relaxamento miofascial',
        preferred_label_side: 'left',
      },
      {
        point_id: 'coluna_cervical',
        label: 'Coluna Cervical',
        surface: 'anterior',
        coords_2d: { x: 0.346, y: 0.632 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'left',
      },
      {
        point_id: 'occipital',
        label: 'Occipital',
        surface: 'anterior',
        coords_2d: { x: 0.448, y: 0.706 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'left',
      },
      {
        point_id: 'frontal',
        label: 'Frontal (Testa)',
        surface: 'anterior',
        coords_2d: { x: 0.568, y: 0.73 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'right',
      },
    ],
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    patient_id: null,
    title: 'Protocolo Lombociatalgia',
    is_template: true,
    session_date: '2026-01-01',
    ear_side: 'right',
    chief_complaint: 'Dor lombar irradiada para glúteo e membro inferior',
    clinical_notes: 'Alternar orelha a cada 7 dias conforme evolução álgica.',
    points: [
      {
        point_id: 'shen_men',
        label: 'Shen Men',
        surface: 'anterior',
        coords_2d: { x: 0.505, y: 0.294 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'right',
      },
      {
        point_id: 'ciatico',
        label: 'Nervo Ciático',
        surface: 'anterior',
        coords_2d: { x: 0.488, y: 0.366 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'right',
      },
      {
        point_id: 'coluna_lombar',
        label: 'Coluna Lombar',
        surface: 'anterior',
        coords_2d: { x: 0.338, y: 0.439 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'left',
      },
      {
        point_id: 'quadril',
        label: 'Quadril',
        surface: 'anterior',
        coords_2d: { x: 0.384, y: 0.356 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'left',
      },
      {
        point_id: 'rim',
        label: 'Rim',
        surface: 'anterior',
        coords_2d: { x: 0.476, y: 0.404 },
        stimulus_type: 'esfera_ouro',
        note: 'Tonificação óssea/lombar',
        preferred_label_side: 'right',
      },
      {
        point_id: 'talamo',
        label: 'Tálamo',
        surface: 'internal',
        coords_2d: { x: 0.508, y: 0.691 },
        stimulus_type: 'semente',
        note: '',
        preferred_label_side: 'left',
      },
    ],
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
  },
];

function sanitizeCatalogPoint(raw: Partial<CatalogPoint>, index: number): CatalogPoint {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Ponto inválido na posição ${index} do catálogo.`);
  }
  const id = String(raw.id ?? '').trim();
  const name = String(raw.name ?? '').trim();
  if (!id || !name) {
    throw new Error(`Ponto na posição ${index} não possui "id" ou "name" obrigatório.`);
  }

  const coordsX = Number(raw.coords_2d?.x);
  const coordsY = Number(raw.coords_2d?.y);
  if (Number.isNaN(coordsX) || Number.isNaN(coordsY)) {
    throw new Error(`Coordenadas inválidas no ponto "${name}" (${id}).`);
  }

  const validSurfaces: PointSurface[] = ['anterior', 'posterior', 'internal'];
  const surface: PointSurface = validSurfaces.includes(raw.surface as PointSurface)
    ? (raw.surface as PointSurface)
    : 'anterior';

  return {
    id,
    code: String(raw.code ?? 'PT').trim(),
    name,
    aliases: Array.isArray(raw.aliases)
      ? raw.aliases.map((s) => String(s).trim()).filter(Boolean)
      : [],
    anatomical_zone: ((raw.anatomical_zone as AnatomicalZone) || 'outros') as AnatomicalZone,
    anatomical_zone_label: String(raw.anatomical_zone_label ?? 'Zona Geral').trim(),
    body_system: (raw.body_system as BodySystem) || 'outros',
    body_parts: Array.isArray(raw.body_parts)
      ? raw.body_parts.map((s) => String(s).trim()).filter(Boolean)
      : [],
    indications: Array.isArray(raw.indications)
      ? raw.indications.map((s) => String(s).trim()).filter(Boolean)
      : [],
    surface,
    coords_2d: {
      x: round3(coordsX),
      y: round3(coordsY),
    },
    coords_3d: raw.coords_3d ?? null,
    preferred_label_side:
      raw.preferred_label_side === 'left' || raw.preferred_label_side === 'right'
        ? raw.preferred_label_side
        : undefined,
    clinical_notes: String(raw.clinical_notes ?? '').trim(),
  };
}

export function validateAndNormalizeCatalog(raw: unknown): PointsCatalog {
  if (!raw || typeof raw !== 'object') {
    throw new Error('O arquivo JSON informado não contém um objeto válido.');
  }

  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.points) || obj.points.length === 0) {
    throw new Error('O catálogo JSON deve conter um array "points" com pelo menos 1 ponto.');
  }

  const seenIds = new Set<string>();
  const points: CatalogPoint[] = obj.points.map((item, idx) => {
    const clean = sanitizeCatalogPoint(item as Partial<CatalogPoint>, idx);
    if (seenIds.has(clean.id)) {
      throw new Error(`ID duplicado encontrado no catálogo: "${clean.id}".`);
    }
    seenIds.add(clean.id);
    return clean;
  });

  const aspect = obj.aspect_ratio as { width?: number; height?: number } | undefined;

  return {
    schema_version: String(obj.schema_version ?? '1.0.0'),
    updated_at: String(obj.updated_at ?? new Date().toISOString()),
    school: String(obj.school ?? 'Padrão Consultório'),
    reference_ear: 'right',
    aspect_ratio: {
      width: Number(aspect?.width) || 1000,
      height: Number(aspect?.height) || 1400,
    },
    points,
  };
}

async function fetchFactoryDefaultCatalog(): Promise<PointsCatalog> {
  const response = await fetch(publicAsset('assets/default_catalog.json'), {
    cache: 'no-cache',
  });
  if (!response.ok) {
    throw new Error(`Falha ao buscar default_catalog.json (HTTP ${response.status})`);
  }
  const raw = (await response.json()) as unknown;
  return validateAndNormalizeCatalog(raw);
}

async function touchCatalogUpdatedAt(): Promise<string> {
  const now = new Date().toISOString();
  const existing = await db.catalog_meta.get('main_catalog_meta');
  if (existing) {
    await db.catalog_meta.update('main_catalog_meta', { updated_at: now });
  }
  await getOrInitSyncState();
  await db.sync_state.update('main_sync_state', { has_pending_changes: true });
  return now;
}

export const dexieCatalogRepository: CatalogRepository = {
  async loadOrSeedCatalog(): Promise<PointsCatalog> {
    const count = await db.catalog_points.count();
    const meta = await db.catalog_meta.get('main_catalog_meta');

    if (count > 0 && meta) {
      const rawPoints = await db.catalog_points.toArray();
      let points = rawPoints;
      if (Array.isArray(meta.point_order) && meta.point_order.length > 0) {
        const rank = new Map(meta.point_order.map((id, idx) => [id, idx]));
        points = [...rawPoints].sort(
          (a, b) => (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999)
        );
      }
      return {
        schema_version: meta.schema_version,
        updated_at: meta.updated_at,
        school: meta.school,
        reference_ear: 'right',
        aspect_ratio: meta.aspect_ratio,
        points,
      };
    }

    const factory = await fetchFactoryDefaultCatalog();
    return this.replaceFullCatalog(factory);
  },

  async savePoint(point: CatalogPoint): Promise<string> {
    const normalized: CatalogPoint = {
      ...point,
      coords_2d: {
        x: round3(point.coords_2d.x),
        y: round3(point.coords_2d.y),
      },
    };

    await db.transaction('rw', db.catalog_points, db.catalog_meta, async () => {
      await db.catalog_points.put(normalized);
      const meta = await db.catalog_meta.get('main_catalog_meta');
      if (meta) {
        const order = meta.point_order ?? [];
        if (!order.includes(normalized.id)) {
          await db.catalog_meta.update('main_catalog_meta', {
            point_order: [...order, normalized.id],
          });
        }
      }
    });

    return touchCatalogUpdatedAt();
  },

  async deletePoint(pointId: string): Promise<string> {
    await db.catalog_points.delete(pointId);
    return touchCatalogUpdatedAt();
  },

  async replaceFullCatalog(catalog: PointsCatalog): Promise<PointsCatalog> {
    const clean = validateAndNormalizeCatalog({
      ...catalog,
      updated_at: new Date().toISOString(),
    });

    const metaRecord: CatalogMetaRecord = {
      id: 'main_catalog_meta',
      schema_version: clean.schema_version,
      updated_at: clean.updated_at,
      school: clean.school,
      reference_ear: 'right',
      aspect_ratio: clean.aspect_ratio,
      point_order: clean.points.map((p) => p.id),
    };

    await db.transaction('rw', db.catalog_points, db.catalog_meta, async () => {
      await db.catalog_points.clear();
      await db.catalog_points.bulkPut(clean.points);
      await db.catalog_meta.put(metaRecord);
    });

    return clean;
  },

  async resetToFactoryDefault(): Promise<PointsCatalog> {
    const factory = await fetchFactoryDefaultCatalog();
    return this.replaceFullCatalog(factory);
  },

  async updateSchoolName(school: string): Promise<string> {
    const now = new Date().toISOString();
    await db.catalog_meta.update('main_catalog_meta', {
      school: school.trim() || 'Padrão Consultório',
      updated_at: now,
    });
    return now;
  },
};

export const dexieClinicalRepository: ClinicalRepository = {
  async loadClinicalSnapshot() {
    const sync = await getOrInitSyncState();

    let profile = await db.profile.get('default_profile');
    if (!profile) {
      profile = { ...DEFAULT_THERAPIST_PROFILE };
      await db.profile.put(profile);
    }

    const totalSessions = await db.sessions.count();
    if (totalSessions === 0) {
      await db.sessions.bulkPut(STARTER_PROTOCOL_TEMPLATES);
    }

    const allPatients = await db.patients.toArray();
    const allSessions = await db.sessions.toArray();

    const activePatients = allPatients
      .filter((p) => !p.deleted_at)
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    const activeSessions = allSessions
      .filter((s) => !s.deleted_at)
      .sort((a, b) => {
        const byDate = b.session_date.localeCompare(a.session_date);
        if (byDate !== 0) return byDate;
        return b.updated_at.localeCompare(a.updated_at);
      });

    return {
      profile,
      patients: activePatients,
      sessions: activeSessions,
      hasPendingChanges: sync.has_pending_changes,
      lastBackupAt: sync.last_backup_at,
      linkedFolderName: sync.linked_folder_name,
    };
  },

  async saveProfile(profile: TherapistProfile): Promise<TherapistProfile> {
    const updated: TherapistProfile = {
      ...profile,
      id: 'default_profile',
      updated_at: new Date().toISOString(),
    };
    await db.profile.put(updated);
    await this.setPendingChanges(true);
    return updated;
  },

  async upsertPatient(patient: Patient): Promise<Patient> {
    const now = new Date().toISOString();
    const saved: Patient = {
      ...patient,
      created_at: patient.created_at || now,
      updated_at: now,
      deleted_at: null,
    };
    await db.patients.put(saved);
    await this.setPendingChanges(true);
    return saved;
  },

  async softDeletePatient(patientId: string): Promise<void> {
    const now = new Date().toISOString();
    await db.transaction('rw', db.patients, db.sessions, async () => {
      const existing = await db.patients.get(patientId);
      if (existing) {
        await db.patients.put({
          ...existing,
          updated_at: now,
          deleted_at: now,
        });
      }

      const patientSessions = await db.sessions
        .where('patient_id')
        .equals(patientId)
        .toArray();

      for (const s of patientSessions) {
        if (!s.is_template && !s.deleted_at) {
          await db.sessions.put({
            ...s,
            updated_at: now,
            deleted_at: now,
          });
        }
      }
    });
    await this.setPendingChanges(true);
  },

  async upsertSession(session: ClinicalSession): Promise<ClinicalSession> {
    const now = new Date().toISOString();
    const saved: ClinicalSession = {
      ...session,
      created_at: session.created_at || now,
      updated_at: now,
      deleted_at: null,
    };
    await db.sessions.put(saved);
    await this.setPendingChanges(true);
    return saved;
  },

  async softDeleteSession(sessionId: string): Promise<void> {
    const now = new Date().toISOString();
    const existing = await db.sessions.get(sessionId);
    if (existing) {
      await db.sessions.put({
        ...existing,
        updated_at: now,
        deleted_at: now,
      });
      await this.setPendingChanges(true);
    }
  },

  async buildFullBackupPayload(): Promise<BackupData> {
    const profile =
      (await db.profile.get('default_profile')) ?? { ...DEFAULT_THERAPIST_PROFILE };
    const patients = await db.patients.toArray();
    const sessions = await db.sessions.toArray();

    return {
      schema_version: '1.0.0',
      exported_at: new Date().toISOString(),
      therapist_profile: profile,
      patients,
      sessions,
    };
  },

  async mergeIncomingBackup(incoming: BackupData) {
    const local = await this.buildFullBackupPayload();
    const { merged, summary } = mergeBackupData(local, incoming);

    await db.transaction('rw', db.profile, db.patients, db.sessions, async () => {
      await db.profile.put(merged.therapist_profile);
      if (merged.patients.length > 0) {
        await db.patients.bulkPut(merged.patients);
      }
      if (merged.sessions.length > 0) {
        await db.sessions.bulkPut(merged.sessions);
      }
    });

    return { merged, summary };
  },

  async markBackupCompleted(): Promise<string> {
    const now = new Date().toISOString();
    await getOrInitSyncState();
    await db.sync_state.update('main_sync_state', {
      has_pending_changes: false,
      last_backup_at: now,
    });
    return now;
  },

  async setPendingChanges(pending: boolean): Promise<void> {
    await getOrInitSyncState();
    await db.sync_state.update('main_sync_state', {
      has_pending_changes: pending,
    });
  },
};

export const fileSyncAdapter: StorageAdapter = {
  adapterName: 'Local File + Google Drive Folder Adapter (Nível 1)',
  supportsDirectoryLink:
    typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function',

  async exportCatalogJson(catalog: PointsCatalog): Promise<void> {
    const exportPayload: PointsCatalog = {
      schema_version: catalog.schema_version || '1.0.0',
      updated_at: new Date().toISOString(),
      school: catalog.school || 'Padrão Consultório',
      reference_ear: 'right',
      aspect_ratio: catalog.aspect_ratio || { width: 1000, height: 1400 },
      points: catalog.points.map((pt) => ({
        ...pt,
        coords_2d: {
          x: round3(pt.coords_2d.x),
          y: round3(pt.coords_2d.y),
        },
      })),
    };

    downloadJsonBlob('points_catalog.json', exportPayload);
  },

  async importCatalogJsonFromFile(file: File): Promise<PointsCatalog> {
    const text = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('O arquivo selecionado não é um JSON válido.');
    }
    return validateAndNormalizeCatalog(parsed);
  },

  async exportBackupJson(data: BackupData): Promise<void> {
    const payload: BackupData = {
      ...data,
      schema_version: '1.0.0',
      exported_at: new Date().toISOString(),
    };
    downloadJsonBlob('auriculomap_backup.json', payload);
  },

  async importBackupJsonFromFile(file: File): Promise<BackupData> {
    const text = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('O arquivo selecionado não é um JSON válido.');
    }
    return validateAndNormalizeBackupData(parsed);
  },

  async linkLocalDriveDirectory(): Promise<string> {
    if (!window.showDirectoryPicker) {
      throw new Error(
        'Seu navegador não suporta vinculação direta de pasta (disponível no Chrome ou Edge para computador). Use Exportar/Importar JSON normalmente.'
      );
    }

    const handle = await window.showDirectoryPicker({
      id: 'auriculomap_drive_folder',
      mode: 'readwrite',
    });

    await ensureDirectoryPermission(handle, 'readwrite');
    await getOrInitSyncState();
    await db.sync_state.update('main_sync_state', {
      linked_folder_name: handle.name,
      directory_handle: handle,
    });

    return handle.name;
  },

  async unlinkLocalDriveDirectory(): Promise<void> {
    await getOrInitSyncState();
    await db.sync_state.update('main_sync_state', {
      linked_folder_name: null,
      directory_handle: null,
    });
  },

  async saveAllToLinkedDirectory(
    backup: BackupData,
    catalog: PointsCatalog
  ): Promise<string> {
    const sync = await getOrInitSyncState();
    if (!sync.directory_handle) {
      throw new Error('Nenhuma pasta local vinculada no momento.');
    }

    await ensureDirectoryPermission(sync.directory_handle, 'readwrite');
    const now = new Date().toISOString();

    const backupPayload: BackupData = {
      ...backup,
      schema_version: '1.0.0',
      exported_at: now,
    };

    const catalogPayload: PointsCatalog = {
      ...catalog,
      schema_version: catalog.schema_version || '1.0.0',
      updated_at: now,
    };

    await writeTextFileToDirectory(
      sync.directory_handle,
      'auriculomap_backup.json',
      JSON.stringify(backupPayload, null, 2)
    );

    await writeTextFileToDirectory(
      sync.directory_handle,
      'points_catalog.json',
      JSON.stringify(catalogPayload, null, 2)
    );

    await db.sync_state.update('main_sync_state', {
      has_pending_changes: false,
      last_backup_at: now,
    });

    return now;
  },

  async readBackupFromLinkedDirectory(): Promise<BackupData> {
    const sync = await getOrInitSyncState();
    if (!sync.directory_handle) {
      throw new Error('Nenhuma pasta local vinculada no momento.');
    }

    await ensureDirectoryPermission(sync.directory_handle, 'read');

    let fileHandle;
    try {
      fileHandle = await sync.directory_handle.getFileHandle('auriculomap_backup.json');
    } catch {
      throw new Error(
        `O arquivo "auriculomap_backup.json" ainda não existe na pasta "${sync.linked_folder_name}". Salve um primeiro backup nela.`
      );
    }

    const file = await fileHandle.getFile();
    const text = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('O arquivo auriculomap_backup.json na pasta vinculada está corrompido.');
    }

    return validateAndNormalizeBackupData(parsed);
  },

  async saveExportedPngToLinkedDirectory(
    filename: string,
    pngBlob: Blob
  ): Promise<string> {
    const sync = await getOrInitSyncState();
    if (!sync.directory_handle) {
      throw new Error('Nenhuma pasta local vinculada no momento.');
    }

    await ensureDirectoryPermission(sync.directory_handle, 'readwrite');
    const exportsDir = await sync.directory_handle.getDirectoryHandle('exports', {
      create: true,
    });
    const fileHandle = await exportsDir.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(pngBlob);
    await writable.close();

    return `${sync.linked_folder_name ?? 'AuriculoMap'}/exports/${filename}`;
  },
};
