import type { Coords2D, EarSide, LabelSide, PointSurface } from './catalog';

export type StimulusType =
  | 'semente'
  | 'esfera_ouro'
  | 'esfera_prata'
  | 'cristal'
  | 'agulha'
  | 'sangria';

export interface StimulusMeta {
  label: string;
  shortLabel: string;
  color: string;
  fillHex: string;
  strokeHex: string;
  symbol: string;
}

export const STIMULUS_META: Record<StimulusType, StimulusMeta> = {
  semente: {
    label: 'Semente (Mostarda/Vaccaria)',
    shortLabel: 'Semente',
    color: 'bg-amber-600 text-white',
    fillHex: '#d97706',
    strokeHex: '#78350f',
    symbol: '●',
  },
  esfera_ouro: {
    label: 'Esfera de Ouro',
    shortLabel: 'Esf. Ouro',
    color: 'bg-yellow-500 text-slate-950',
    fillHex: '#eab308',
    strokeHex: '#854d0e',
    symbol: '◆',
  },
  esfera_prata: {
    label: 'Esfera de Prata / Inox',
    shortLabel: 'Esf. Prata',
    color: 'bg-slate-400 text-slate-950',
    fillHex: '#94a3b8',
    strokeHex: '#334155',
    symbol: '◇',
  },
  cristal: {
    label: 'Cristal Radiônico',
    shortLabel: 'Cristal',
    color: 'bg-cyan-500 text-white',
    fillHex: '#06b6d4',
    strokeHex: '#155e75',
    symbol: '✦',
  },
  agulha: {
    label: 'Agulha Semipermanente / Sistêmica',
    shortLabel: 'Agulha',
    color: 'bg-teal-600 text-white',
    fillHex: '#0d9488',
    strokeHex: '#134e4a',
    symbol: '▲',
  },
  sangria: {
    label: 'Sangria Terapêutica',
    shortLabel: 'Sangria',
    color: 'bg-rose-600 text-white',
    fillHex: '#e11d48',
    strokeHex: '#881337',
    symbol: '▼',
  },
};

export interface SessionPoint {
  point_id: string;
  label: string;
  surface: PointSurface;
  coords_2d: Coords2D;
  stimulus_type: StimulusType;
  note: string;
  is_custom?: boolean;
  preferred_label_side?: LabelSide;
}

export interface TherapistProfile {
  id: string;
  full_name: string;
  clinic_name: string;
  logo_data_url: string;
  whatsapp: string;
  email: string;
  instagram: string;
  default_instructions: string;
  updated_at: string;
}

export interface Patient {
  id: string;
  name: string;
  phone: string;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface ClinicalSession {
  id: string;
  patient_id: string | null;
  title: string;
  is_template: boolean;
  session_date: string;
  ear_side: EarSide;
  chief_complaint: string;
  clinical_notes: string;
  points: SessionPoint[];
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface BackupData {
  schema_version: string;
  exported_at: string;
  therapist_profile: TherapistProfile;
  patients: Patient[];
  sessions: ClinicalSession[];
}
