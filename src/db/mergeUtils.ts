import type { EarSide, PointSurface } from '../types/catalog';
import type {
  BackupData,
  ClinicalSession,
  Patient,
  SessionPoint,
  StimulusType,
  TherapistProfile,
} from '../types/clinical';

export interface MergeSummary {
  patientsAdded: number;
  patientsUpdated: number;
  sessionsAdded: number;
  sessionsUpdated: number;
  templatesAdded: number;
  templatesUpdated: number;
  profileUpdated: boolean;
}

export const DEFAULT_THERAPIST_PROFILE: TherapistProfile = {
  id: 'default_profile',
  full_name: 'Profª. Nome da Terapeuta',
  clinic_name: 'Auriculoterapia & Práticas Integrativas',
  logo_data_url: '',
  whatsapp: '',
  email: '',
  instagram: '',
  default_instructions:
    'Pressionar suavemente cada ponto 3x ao dia por 30 segundos. Manter seco após o banho e retirar após 5 a 7 dias ou em caso de desconforto.',
  updated_at: '1970-01-01T00:00:00.000Z',
};

function parseTimestamp(iso: string | undefined | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

function sanitizeSessionPoint(raw: Partial<SessionPoint>, idx: number): SessionPoint {
  const validSurfaces: PointSurface[] = ['anterior', 'posterior', 'internal'];
  const validStimuli: StimulusType[] = [
    'semente',
    'esfera_ouro',
    'esfera_prata',
    'cristal',
    'agulha',
    'sangria',
  ];

  const x = Number(raw.coords_2d?.x ?? 0.5);
  const y = Number(raw.coords_2d?.y ?? 0.5);

  return {
    point_id: String(raw.point_id ?? `pt_${idx}`).trim(),
    label: String(raw.label ?? 'Ponto').trim(),
    surface: validSurfaces.includes(raw.surface as PointSurface)
      ? (raw.surface as PointSurface)
      : 'anterior',
    coords_2d: {
      x: Number(Math.max(0, Math.min(1, Number.isNaN(x) ? 0.5 : x)).toFixed(4)),
      y: Number(Math.max(0, Math.min(1, Number.isNaN(y) ? 0.5 : y)).toFixed(4)),
    },
    stimulus_type: validStimuli.includes(raw.stimulus_type as StimulusType)
      ? (raw.stimulus_type as StimulusType)
      : 'semente',
    note: String(raw.note ?? ''),
    is_custom: Boolean(raw.is_custom),
    preferred_label_side:
      raw.preferred_label_side === 'left' || raw.preferred_label_side === 'right'
        ? raw.preferred_label_side
        : undefined,
  };
}

export function validateAndNormalizeBackupData(raw: unknown): BackupData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('O arquivo selecionado não contém um objeto JSON válido.');
  }

  const obj = raw as Record<string, unknown>;

  if (Array.isArray(obj.points) && !Array.isArray(obj.patients) && !Array.isArray(obj.sessions)) {
    throw new Error(
      'Este arquivo parece ser um catálogo de pontos (points_catalog.json). Para importar pontos, utilize a tela de Calibração.'
    );
  }

  if (!Array.isArray(obj.patients) || !Array.isArray(obj.sessions)) {
    throw new Error(
      'Formato inválido: o arquivo de backup deve conter as listas "patients" e "sessions".'
    );
  }

  const nowIso = new Date().toISOString();
  const rawProfile = (obj.therapist_profile ?? {}) as Partial<TherapistProfile>;

  const therapist_profile: TherapistProfile = {
    id: 'default_profile',
    full_name: String(rawProfile.full_name ?? DEFAULT_THERAPIST_PROFILE.full_name),
    clinic_name: String(rawProfile.clinic_name ?? DEFAULT_THERAPIST_PROFILE.clinic_name),
    logo_data_url: String(rawProfile.logo_data_url ?? ''),
    whatsapp: String(rawProfile.whatsapp ?? ''),
    email: String(rawProfile.email ?? ''),
    instagram: String(rawProfile.instagram ?? ''),
    default_instructions: String(
      rawProfile.default_instructions ?? DEFAULT_THERAPIST_PROFILE.default_instructions
    ),
    updated_at: String(rawProfile.updated_at ?? DEFAULT_THERAPIST_PROFILE.updated_at),
  };

  const patients: Patient[] = obj.patients.map((item, index) => {
    const p = (item ?? {}) as Partial<Patient>;
    const id = String(p.id ?? '').trim();
    const name = String(p.name ?? '').trim();
    if (!id || !name) {
      throw new Error(`Paciente inválido na posição ${index} do arquivo de backup.`);
    }
    const createdAt = String(p.created_at ?? p.updated_at ?? nowIso);
    const updatedAt = String(p.updated_at ?? createdAt);
    return {
      id,
      name,
      phone: String(p.phone ?? ''),
      notes: String(p.notes ?? ''),
      created_at: createdAt,
      updated_at: updatedAt,
      deleted_at: p.deleted_at ? String(p.deleted_at) : null,
    };
  });

  const sessions: ClinicalSession[] = obj.sessions.map((item, index) => {
    const s = (item ?? {}) as Partial<ClinicalSession>;
    const id = String(s.id ?? '').trim();
    if (!id) {
      throw new Error(`Sessão inválida na posição ${index} do arquivo de backup.`);
    }
    const createdAt = String(s.created_at ?? s.updated_at ?? nowIso);
    const updatedAt = String(s.updated_at ?? createdAt);
    const earSide: EarSide = s.ear_side === 'left' ? 'left' : 'right';

    return {
      id,
      patient_id: s.patient_id ? String(s.patient_id) : null,
      title: String(s.title ?? 'Sessão de Auriculoterapia'),
      is_template: Boolean(s.is_template),
      session_date: String(s.session_date ?? createdAt.slice(0, 10)),
      ear_side: earSide,
      chief_complaint: String(s.chief_complaint ?? ''),
      clinical_notes: String(s.clinical_notes ?? ''),
      points: Array.isArray(s.points)
        ? s.points.map((pt, idx) => sanitizeSessionPoint(pt, idx))
        : [],
      created_at: createdAt,
      updated_at: updatedAt,
      deleted_at: s.deleted_at ? String(s.deleted_at) : null,
    };
  });

  return {
    schema_version: String(obj.schema_version ?? '1.0.0'),
    exported_at: String(obj.exported_at ?? nowIso),
    therapist_profile,
    patients,
    sessions,
  };
}

/**
 * Sincronização Segura PC <-> Celular (Seção 7.2):
 * Mescla pacientes, sessões, protocolos modelo e perfil do terapeuta comparando UUID + updated_at,
 * garantindo zero perda de atendimentos recentes e propagando soft-deletes mais novos.
 */
export function mergeBackupData(
  local: BackupData,
  incoming: BackupData
): { merged: BackupData; summary: MergeSummary } {
  const summary: MergeSummary = {
    patientsAdded: 0,
    patientsUpdated: 0,
    sessionsAdded: 0,
    sessionsUpdated: 0,
    templatesAdded: 0,
    templatesUpdated: 0,
    profileUpdated: false,
  };

  // 1. Perfil da clínica/terapeuta
  let mergedProfile = local.therapist_profile;
  if (
    parseTimestamp(incoming.therapist_profile.updated_at) >
    parseTimestamp(local.therapist_profile.updated_at)
  ) {
    mergedProfile = { ...incoming.therapist_profile, id: 'default_profile' };
    summary.profileUpdated = true;
  }

  // 2. Pacientes (por UUID + updated_at)
  const patientsMap = new Map<string, Patient>();
  for (const p of local.patients) {
    patientsMap.set(p.id, p);
  }
  for (const inc of incoming.patients) {
    const existing = patientsMap.get(inc.id);
    if (!existing) {
      patientsMap.set(inc.id, inc);
      if (!inc.deleted_at) {
        summary.patientsAdded += 1;
      }
    } else if (parseTimestamp(inc.updated_at) > parseTimestamp(existing.updated_at)) {
      patientsMap.set(inc.id, inc);
      summary.patientsUpdated += 1;
    }
  }

  // 3. Sessões e Protocolos Modelo (por UUID + updated_at)
  const sessionsMap = new Map<string, ClinicalSession>();
  for (const s of local.sessions) {
    sessionsMap.set(s.id, s);
  }
  for (const inc of incoming.sessions) {
    const existing = sessionsMap.get(inc.id);
    if (!existing) {
      sessionsMap.set(inc.id, inc);
      if (!inc.deleted_at) {
        if (inc.is_template) {
          summary.templatesAdded += 1;
        } else {
          summary.sessionsAdded += 1;
        }
      }
    } else if (parseTimestamp(inc.updated_at) > parseTimestamp(existing.updated_at)) {
      sessionsMap.set(inc.id, inc);
      if (inc.is_template) {
        summary.templatesUpdated += 1;
      } else {
        summary.sessionsUpdated += 1;
      }
    }
  }

  return {
    merged: {
      schema_version: '1.0.0',
      exported_at: new Date().toISOString(),
      therapist_profile: mergedProfile,
      patients: Array.from(patientsMap.values()),
      sessions: Array.from(sessionsMap.values()),
    },
    summary,
  };
}
