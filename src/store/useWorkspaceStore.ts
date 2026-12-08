import { create } from 'zustand';
import type { CatalogPoint, Coords2D, EarFace, EarSide, PointSurface } from '../types/catalog';
import type { ClinicalSession, SessionPoint, StimulusType } from '../types/clinical';
import { getLocalTodayIsoDate } from './useAppStore';

interface WorkspaceState {
  /** Vínculo Clínico com Paciente e Sessão Salva */
  activeSessionId: string | null;
  activePatientId: string | null;
  patientName: string;
  sessionTitle: string;
  sessionDate: string;
  isEditingTemplate: boolean;
  isDirty: boolean;

  /** Estado Anatômico do Protocolo */
  earSide: EarSide;
  activeFace: EarFace;
  defaultStimulus: StimulusType;
  selectedPoints: SessionPoint[];
  chiefComplaint: string;
  clinicalNotes: string;

  /** Controles Visuais do Palco 2D */
  showLeaderLines: boolean;
  showAllCatalogPoints: boolean;
  isFreePointMode: boolean;
  hoveredPointId: string | null;
  focusedPointId: string | null;

  /** Ações */
  setActivePatient: (patientId: string | null, patientName?: string) => void;
  setPatientName: (name: string) => void;
  setSessionTitle: (title: string) => void;
  setSessionDate: (date: string) => void;
  setEarSide: (side: EarSide) => void;
  toggleEarSide: () => void;
  setActiveFace: (face: EarFace) => void;
  setDefaultStimulus: (stimulus: StimulusType) => void;
  setChiefComplaint: (text: string) => void;
  setClinicalNotes: (text: string) => void;

  setShowLeaderLines: (show: boolean) => void;
  setShowAllCatalogPoints: (show: boolean) => void;
  setIsFreePointMode: (active: boolean) => void;
  setHoveredPointId: (id: string | null) => void;
  setFocusedPointId: (id: string | null) => void;

  toggleCatalogPoint: (point: CatalogPoint) => void;
  addFreePoint: (params: {
    label: string;
    coords_2d: Coords2D;
    surface: PointSurface;
    stimulus_type?: StimulusType;
    note?: string;
  }) => void;
  removePoint: (pointId: string) => void;
  updatePointStimulus: (pointId: string, stimulus: StimulusType) => void;
  updatePointNote: (pointId: string, note: string) => void;
  updatePointLabel: (pointId: string, label: string) => void;
  clearProtocol: () => void;
  loadStressTestCluster: (catalogPoints: CatalogPoint[]) => void;

  /** Fluxos Clínicos (Pacientes, Histórico e Modelos) */
  startNewSession: (patient?: { id: string; name: string } | null) => void;
  loadSessionIntoWorkspace: (session: ClinicalSession, patientName?: string) => void;
  applyTemplateToWorkspace: (template: ClinicalSession) => void;
  markWorkspaceSaved: (session: ClinicalSession) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  activeSessionId: null,
  activePatientId: null,
  patientName: 'Atendimento Avulso',
  sessionTitle: 'Sessão 01',
  sessionDate: getLocalTodayIsoDate(),
  isEditingTemplate: false,
  isDirty: false,

  earSide: 'right',
  activeFace: 'anterior',
  defaultStimulus: 'semente',
  selectedPoints: [],
  chiefComplaint: '',
  clinicalNotes: '',

  showLeaderLines: true,
  showAllCatalogPoints: true,
  isFreePointMode: false,
  hoveredPointId: null,
  focusedPointId: null,

  setActivePatient: (patientId, patientName) =>
    set((state) => ({
      activePatientId: patientId,
      patientName: patientName ?? (patientId ? state.patientName : 'Atendimento Avulso'),
      isEditingTemplate: false,
      isDirty: true,
    })),

  setPatientName: (patientName) => set({ patientName }),
  setSessionTitle: (sessionTitle) => set({ sessionTitle, isDirty: true }),
  setSessionDate: (sessionDate) => set({ sessionDate, isDirty: true }),
  setEarSide: (earSide) => set({ earSide, isDirty: true }),
  toggleEarSide: () =>
    set((state) => ({
      earSide: state.earSide === 'right' ? 'left' : 'right',
      isDirty: true,
    })),
  setActiveFace: (activeFace) => set({ activeFace, isFreePointMode: false }),
  setDefaultStimulus: (defaultStimulus) => set({ defaultStimulus }),
  setChiefComplaint: (chiefComplaint) => set({ chiefComplaint, isDirty: true }),
  setClinicalNotes: (clinicalNotes) => set({ clinicalNotes, isDirty: true }),

  setShowLeaderLines: (showLeaderLines) => set({ showLeaderLines }),
  setShowAllCatalogPoints: (showAllCatalogPoints) => set({ showAllCatalogPoints }),
  setIsFreePointMode: (isFreePointMode) => set({ isFreePointMode }),
  setHoveredPointId: (hoveredPointId) => set({ hoveredPointId }),
  setFocusedPointId: (focusedPointId) =>
    set((state) => ({
      focusedPointId,
      activeFace: (() => {
        if (!focusedPointId) return state.activeFace;
        const found = state.selectedPoints.find((p) => p.point_id === focusedPointId);
        if (!found) return state.activeFace;
        return found.surface === 'posterior' ? 'posterior' : 'anterior';
      })(),
    })),

  toggleCatalogPoint: (catalogPoint) => {
    const { selectedPoints, defaultStimulus, activeFace } = get();
    const exists = selectedPoints.some((p) => p.point_id === catalogPoint.id);

    const targetFace: EarFace =
      catalogPoint.surface === 'posterior' ? 'posterior' : 'anterior';

    if (exists) {
      set({
        selectedPoints: selectedPoints.filter((p) => p.point_id !== catalogPoint.id),
        isDirty: true,
      });
    } else {
      const snapshot: SessionPoint = {
        point_id: catalogPoint.id,
        label: catalogPoint.name,
        surface: catalogPoint.surface,
        coords_2d: { ...catalogPoint.coords_2d },
        stimulus_type: defaultStimulus,
        note: '',
        is_custom: false,
        preferred_label_side: catalogPoint.preferred_label_side,
      };
      set({
        selectedPoints: [...selectedPoints, snapshot],
        activeFace: exists ? activeFace : targetFace,
        focusedPointId: catalogPoint.id,
        isDirty: true,
      });
    }
  },

  addFreePoint: ({ label, coords_2d, surface, stimulus_type, note }) => {
    const { selectedPoints, defaultStimulus } = get();
    const id = `custom_${crypto.randomUUID().slice(0, 8)}`;
    const newPoint: SessionPoint = {
      point_id: id,
      label: label.trim() || 'Ponto Livre',
      surface,
      coords_2d,
      stimulus_type: stimulus_type ?? defaultStimulus,
      note: note ?? '',
      is_custom: true,
    };
    set({
      selectedPoints: [...selectedPoints, newPoint],
      isFreePointMode: false,
      focusedPointId: id,
      isDirty: true,
    });
  },

  removePoint: (pointId) =>
    set((state) => ({
      selectedPoints: state.selectedPoints.filter((p) => p.point_id !== pointId),
      focusedPointId: state.focusedPointId === pointId ? null : state.focusedPointId,
      isDirty: true,
    })),

  updatePointStimulus: (pointId, stimulus_type) =>
    set((state) => ({
      selectedPoints: state.selectedPoints.map((p) =>
        p.point_id === pointId ? { ...p, stimulus_type } : p
      ),
      isDirty: true,
    })),

  updatePointNote: (pointId, note) =>
    set((state) => ({
      selectedPoints: state.selectedPoints.map((p) =>
        p.point_id === pointId ? { ...p, note } : p
      ),
      isDirty: true,
    })),

  updatePointLabel: (pointId, label) =>
    set((state) => ({
      selectedPoints: state.selectedPoints.map((p) =>
        p.point_id === pointId ? { ...p, label } : p
      ),
      isDirty: true,
    })),

  clearProtocol: () =>
    set({
      selectedPoints: [],
      chiefComplaint: '',
      clinicalNotes: '',
      focusedPointId: null,
      isFreePointMode: false,
      isDirty: true,
    }),

  loadStressTestCluster: (catalogPoints) => {
    const clusterIds = ['calcaneo', 'tornozelo', 'joelho', 'quadril', 'ciatico', 'shen_men'];
    const defaultStimulus = get().defaultStimulus;
    const points: SessionPoint[] = [];

    for (const id of clusterIds) {
      const found = catalogPoints.find((c) => c.id === id);
      if (found) {
        points.push({
          point_id: found.id,
          label: found.name,
          surface: found.surface,
          coords_2d: { ...found.coords_2d },
          stimulus_type: id === 'shen_men' ? 'esfera_ouro' : defaultStimulus,
          note: '',
          is_custom: false,
          preferred_label_side: found.preferred_label_side,
        });
      }
    }

    set({
      selectedPoints: points,
      activeFace: 'anterior',
      showLeaderLines: true,
      isDirty: true,
    });
  },

  startNewSession: (patient) =>
    set({
      activeSessionId: null,
      activePatientId: patient ? patient.id : null,
      patientName: patient ? patient.name : 'Atendimento Avulso',
      sessionTitle: 'Nova Sessão',
      sessionDate: getLocalTodayIsoDate(),
      isEditingTemplate: false,
      earSide: 'right',
      activeFace: 'anterior',
      selectedPoints: [],
      chiefComplaint: '',
      clinicalNotes: '',
      focusedPointId: null,
      isFreePointMode: false,
      isDirty: false,
    }),

  loadSessionIntoWorkspace: (session, patientName) =>
    set({
      activeSessionId: session.id,
      activePatientId: session.patient_id,
      patientName: session.is_template
        ? `Modelo: ${session.title}`
        : patientName || 'Atendimento Avulso',
      sessionTitle: session.title,
      sessionDate: session.session_date,
      isEditingTemplate: session.is_template,
      earSide: session.ear_side,
      activeFace: 'anterior',
      selectedPoints: session.points.map((pt) => ({
        ...pt,
        coords_2d: { ...pt.coords_2d },
      })),
      chiefComplaint: session.chief_complaint,
      clinicalNotes: session.clinical_notes,
      focusedPointId: null,
      isFreePointMode: false,
      isDirty: false,
    }),

  applyTemplateToWorkspace: (template) =>
    set((state) => ({
      selectedPoints: template.points.map((pt) => ({
        ...pt,
        coords_2d: { ...pt.coords_2d },
      })),
      chiefComplaint: state.chiefComplaint.trim() || template.chief_complaint,
      clinicalNotes: state.clinicalNotes.trim() || template.clinical_notes,
      sessionTitle:
        state.sessionTitle === 'Sessão 01' || state.sessionTitle === 'Nova Sessão'
          ? template.title
          : state.sessionTitle,
      activeFace: 'anterior',
      isDirty: true,
    })),

  markWorkspaceSaved: (session) =>
    set({
      activeSessionId: session.id,
      sessionTitle: session.title,
      sessionDate: session.session_date,
      isEditingTemplate: session.is_template,
      isDirty: false,
    }),
}));
