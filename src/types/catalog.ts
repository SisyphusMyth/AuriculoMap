export type EarSide = 'right' | 'left';

export type EarFace = 'anterior' | 'posterior';

export type PointSurface = 'anterior' | 'posterior' | 'internal';

export type LabelSide = 'left' | 'right';

export type BodySystem =
  | 'pontos_mestres'
  | 'musculoesqueletico'
  | 'orgaos_internos'
  | 'sistema_nervoso'
  | 'endocrino_metabolico'
  | 'outros';

export type AnatomicalZone =
  | 'helice'
  | 'escafa'
  | 'fossa_triangular'
  | 'antelice'
  | 'concha'
  | 'trago'
  | 'antitrago'
  | 'incisura_intertragica'
  | 'lobulo'
  | 'posterior'
  | 'ponto_livre';

export interface Coords2D {
  /** Coordenada horizontal normalizada [0.0, 1.0] referente à orelha direita */
  x: number;
  /** Coordenada vertical normalizada [0.0, 1.0] */
  y: number;
}

export interface Coords3D {
  x: number;
  y: number;
  z: number;
}

export interface CatalogPoint {
  id: string;
  code: string;
  name: string;
  aliases: string[];
  anatomical_zone: AnatomicalZone;
  anatomical_zone_label: string;
  body_system: BodySystem;
  body_parts: string[];
  indications: string[];
  surface: PointSurface;
  coords_2d: Coords2D;
  coords_3d: Coords3D | null;
  preferred_label_side?: LabelSide;
  clinical_notes: string;
}

export interface PointsCatalog {
  schema_version: string;
  updated_at: string;
  school: string;
  reference_ear: 'right';
  aspect_ratio: {
    width: number;
    height: number;
  };
  points: CatalogPoint[];
}

export const BODY_SYSTEM_LABELS: Record<BodySystem, string> = {
  pontos_mestres: 'Pontos Mestres',
  musculoesqueletico: 'Musculoesquelético',
  orgaos_internos: 'Órgãos Internos',
  sistema_nervoso: 'Sistema Nervoso',
  endocrino_metabolico: 'Endócrino & Metabólico',
  outros: 'Outros / Livres',
};

export const ANATOMICAL_ZONE_LABELS: Record<AnatomicalZone, string> = {
  fossa_triangular: 'Fossa Triangular',
  antelice: 'Antélice (Ramos e Corpo)',
  escafa: 'Escafa',
  helice: 'Hélice e Raiz',
  concha: 'Concha (Cimba e Cava)',
  trago: 'Trago',
  antitrago: 'Antítrago',
  incisura_intertragica: 'Incisura Intertrágica',
  lobulo: 'Lóbulo',
  posterior: 'Face Posterior',
  ponto_livre: 'Ponto Livre',
};
