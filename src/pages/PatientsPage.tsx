import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  Calendar,
  CheckCircle2,
  Copy,
  Ear,
  Edit3,
  FlipHorizontal2,
  FolderOpen,
  Phone,
  Plus,
  Printer,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { STIMULUS_META, type ClinicalSession, type Patient } from '../types/clinical';
import { normalizeSearchText } from '../utils/search';
import {
  ExportModal,
  type ExportProtocolSnapshot,
} from '../components/ExportModal/ExportModal';

type PageTab = 'patients' | 'templates';
const UNASSIGNED_BUCKET_ID = '__unassigned__';

function formatBrDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const PatientsPage: React.FC = () => {
  const navigate = useNavigate();

  const {
    patients,
    sessions,
    createOrUpdatePatient,
    deletePatient,
    duplicateSession,
    saveProtocolAsTemplate,
    deleteSession,
  } = useAppStore();

  const {
    activePatientId,
    startNewSession,
    loadSessionIntoWorkspace,
    applyTemplateToWorkspace,
  } = useWorkspaceStore();

  const [tab, setTab] = useState<PageTab>('patients');
  const [selectedBucketId, setSelectedBucketId] = useState<string | null>(
    activePatientId ?? null
  );
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal de criação/edição de paciente
  const [patientModal, setPatientModal] = useState<{
    mode: 'create' | 'edit';
    patient?: Patient;
  } | null>(null);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const [confirmDeletePatientId, setConfirmDeletePatientId] = useState<string | null>(null);
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null);
  const [exportSnapshot, setExportSnapshot] = useState<ExportProtocolSnapshot | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const clinicalSessions = useMemo(
    () => sessions.filter((s) => !s.is_template),
    [sessions]
  );

  const templates = useMemo(
    () => sessions.filter((s) => s.is_template),
    [sessions]
  );

  const unassignedSessions = useMemo(
    () => clinicalSessions.filter((s) => !s.patient_id),
    [clinicalSessions]
  );

  const sessionCountByPatient = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of clinicalSessions) {
      if (s.patient_id) {
        map.set(s.patient_id, (map.get(s.patient_id) ?? 0) + 1);
      }
    }
    return map;
  }, [clinicalSessions]);

  // Seleciona automaticamente o primeiro paciente disponível no Desktop
  useEffect(() => {
    if (selectedBucketId === UNASSIGNED_BUCKET_ID && unassignedSessions.length > 0) {
      return;
    }
    if (selectedBucketId && patients.some((p) => p.id === selectedBucketId)) {
      return;
    }
    if (patients.length > 0) {
      setSelectedBucketId(patients[0].id);
    } else if (unassignedSessions.length > 0) {
      setSelectedBucketId(UNASSIGNED_BUCKET_ID);
    } else {
      setSelectedBucketId(null);
    }
  }, [patients, unassignedSessions.length, selectedBucketId]);

  const filteredPatients = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    if (!q) return patients;
    return patients.filter(
      (p) =>
        normalizeSearchText(p.name).includes(q) ||
        normalizeSearchText(p.phone).includes(q) ||
        normalizeSearchText(p.notes).includes(q)
    );
  }, [patients, searchQuery]);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedBucketId) ?? null,
    [patients, selectedBucketId]
  );

  const displayedSessions: ClinicalSession[] = useMemo(() => {
    if (selectedBucketId === UNASSIGNED_BUCKET_ID) {
      return unassignedSessions;
    }
    if (!selectedPatient) return [];
    return clinicalSessions.filter((s) => s.patient_id === selectedPatient.id);
  }, [selectedBucketId, selectedPatient, clinicalSessions, unassignedSessions]);

  const openCreatePatientModal = () => {
    setFormName('');
    setFormPhone('');
    setFormNotes('');
    setPatientModal({ mode: 'create' });
  };

  const openEditPatientModal = (p: Patient) => {
    setFormName(p.name);
    setFormPhone(p.phone);
    setFormNotes(p.notes);
    setPatientModal({ mode: 'edit', patient: p });
  };

  const handleSavePatientForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const saved = await createOrUpdatePatient({
      id: patientModal?.mode === 'edit' ? patientModal.patient?.id : undefined,
      name: formName,
      phone: formPhone,
      notes: formNotes,
    });

    setPatientModal(null);
    setSelectedBucketId(saved.id);
    setMobileShowDetail(true);
    notify(
      patientModal?.mode === 'edit'
        ? 'Dados do paciente atualizados!'
        : `Paciente "${saved.name}" cadastrado!`
    );
  };

  const handleOpenSessionOnMap = (session: ClinicalSession) => {
    const patName = session.patient_id
      ? patients.find((p) => p.id === session.patient_id)?.name
      : 'Atendimento Avulso';
    loadSessionIntoWorkspace(session, patName);
    navigate('/');
  };

  const handleDuplicateAndInvert = async (
    session: ClinicalSession,
    invertEar: boolean
  ) => {
    const duplicated = await duplicateSession(session.id, { invertEar });
    if (!duplicated) return;
    const patName = duplicated.patient_id
      ? patients.find((p) => p.id === duplicated.patient_id)?.name
      : 'Atendimento Avulso';
    loadSessionIntoWorkspace(duplicated, patName);
    navigate('/');
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-slate-50">
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-14 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{toast}</span>
        </div>
      )}

      {/* Cabeçalho de Navegação Interna: Pacientes vs. Protocolos Modelo */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('patients')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'patients'
                ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Pacientes & Histórico ({patients.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('templates')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'templates'
                ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Protocolos Modelo ({templates.length})</span>
          </button>
        </div>

        {tab === 'patients' ? (
          <button
            type="button"
            onClick={openCreatePatientModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>+ Novo Paciente</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              startNewSession(null);
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Criar Modelo no Mapa</span>
          </button>
        )}
      </div>

      {/* ABA 1: PACIENTES & HISTÓRICO DE SESSÕES */}
      {tab === 'patients' ? (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Coluna Esquerda: Lista de Pacientes */}
          <aside
            className={`h-full w-full shrink-0 flex-col border-r border-slate-200 bg-white md:flex md:w-80 lg:w-[340px] ${
              mobileShowDetail ? 'hidden' : 'flex'
            }`}
          >
            <div className="border-b border-slate-100 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar paciente por nome ou telefone..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto p-2.5 custom-scrollbar">
              {unassignedSessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBucketId(UNASSIGNED_BUCKET_ID);
                    setMobileShowDetail(true);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                    selectedBucketId === UNASSIGNED_BUCKET_ID
                      ? 'border-teal-400 bg-teal-50/80 shadow-sm'
                      : 'border-slate-200/70 bg-slate-50/70 hover:bg-slate-100'
                  }`}
                >
                  <div>
                    <span className="block text-xs font-bold text-slate-800">
                      Atendimentos Avulsos
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Sessões salvas sem paciente vinculado
                    </span>
                  </div>
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                    {unassignedSessions.length}
                  </span>
                </button>
              )}

              {filteredPatients.map((p) => {
                const count = sessionCountByPatient.get(p.id) ?? 0;
                const isSelected = selectedBucketId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedBucketId(p.id);
                      setMobileShowDetail(true);
                    }}
                    className={`flex w-full items-start justify-between gap-2 rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-teal-400 bg-teal-50/80 shadow-sm'
                        : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-slate-900">
                        {p.name}
                      </span>
                      {p.phone && (
                        <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                          <Phone className="h-3 w-3" />
                          {p.phone}
                        </span>
                      )}
                      {p.notes && (
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">
                          {p.notes}
                        </p>
                      )}
                    </div>

                    <span className="shrink-0 rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-900">
                      {count} {count === 1 ? 'sessão' : 'sessões'}
                    </span>
                  </button>
                );
              })}

              {filteredPatients.length === 0 && unassignedSessions.length === 0 && (
                <div className="px-4 py-10 text-center">
                  <p className="text-xs font-semibold text-slate-600">
                    Nenhum paciente cadastrado ainda.
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Cadastre seu primeiro paciente para registrar e duplicar o histórico
                    semanal de atendimentos.
                  </p>
                  <button
                    type="button"
                    onClick={openCreatePatientModal}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Cadastrar Paciente</span>
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* Coluna Direita: Prontuário & Linha do Tempo de Sessões */}
          <main
            className={`h-full min-w-0 flex-1 overflow-y-auto p-4 custom-scrollbar sm:p-6 ${
              mobileShowDetail ? 'block' : 'hidden md:block'
            }`}
          >
            {/* Botão Voltar (apenas Mobile) */}
            <button
              type="button"
              onClick={() => setMobileShowDetail(false)}
              className="mb-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 md:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Todos os Pacientes</span>
            </button>

            {selectedPatient ? (
              <div className="mx-auto max-w-4xl space-y-5">
                {/* Card Resumo do Paciente */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h1 className="text-lg font-bold text-slate-900">
                        {selectedPatient.name}
                      </h1>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        {selectedPatient.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-teal-700" />
                            {selectedPatient.phone}
                          </span>
                        )}
                        <span>
                          {displayedSessions.length}{' '}
                          {displayedSessions.length === 1
                            ? 'sessão registrada'
                            : 'sessões registradas'}
                        </span>
                      </div>
                      {selectedPatient.notes && (
                        <p className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                          {selectedPatient.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditPatientModal(selectedPatient)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Editar</span>
                      </button>

                      {confirmDeletePatientId === selectedPatient.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await deletePatient(selectedPatient.id);
                              setConfirmDeletePatientId(null);
                              setMobileShowDetail(false);
                              notify('Paciente removido.');
                            }}
                            className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            Confirmar Exclusão
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePatientId(null)}
                            className="rounded-xl px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePatientId(selectedPatient.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-100 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          startNewSession({
                            id: selectedPatient.id,
                            name: selectedPatient.name,
                          });
                          navigate('/');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Nova Sessão no Mapa</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Lista de Sessões do Paciente */}
                <div className="space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Histórico de Atendimentos
                  </h2>

                  {displayedSessions.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                      <p className="text-sm font-semibold text-slate-700">
                        Nenhuma sessão salva para {selectedPatient.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Clique em &ldquo;Nova Sessão no Mapa&rdquo; para marcar os pontos
                        auriculares do primeiro atendimento.
                      </p>
                    </div>
                  ) : (
                    displayedSessions.map((session) => (
                      <div
                        key={session.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-300"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-bold text-slate-900">
                                {session.title}
                              </h3>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  session.ear_side === 'right'
                                    ? 'bg-teal-50 text-teal-800'
                                    : 'bg-indigo-50 text-indigo-800'
                                }`}
                              >
                                <Ear className="h-3 w-3" />
                                Orelha {session.ear_side === 'right' ? 'Direita' : 'Esquerda'}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                <Calendar className="h-3.5 w-3.5" />
                                {formatBrDate(session.session_date)}
                              </span>
                            </div>

                            {session.chief_complaint && (
                              <p className="mt-1 text-xs font-medium text-slate-700">
                                <strong>Queixa:</strong> {session.chief_complaint}
                              </p>
                            )}
                            {session.clinical_notes && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                {session.clinical_notes}
                              </p>
                            )}
                          </div>

                          {/* Ações Rápidas da Sessão */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenSessionOnMap(session)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                              <span>Abrir no Mapa</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleDuplicateAndInvert(session, true)}
                              title="Duplica a sessão para hoje invertendo automaticamente a lateralidade da orelha"
                              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                            >
                              <FlipHorizontal2 className="h-3.5 w-3.5 text-teal-700" />
                              <span>
                                Duplicar p/ Orelha{' '}
                                {session.ear_side === 'right' ? 'Esquerda' : 'Direita'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setExportSnapshot({
                                  patientName: selectedPatient.name,
                                  sessionTitle: session.title,
                                  sessionDate: session.session_date,
                                  earSide: session.ear_side,
                                  activeFace: 'anterior',
                                  points: session.points,
                                  chiefComplaint: session.chief_complaint,
                                  clinicalNotes: session.clinical_notes,
                                })
                              }
                              title="Exportar esta sessão em PDF A4 ou PNG"
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Printer className="h-3.5 w-3.5 text-teal-700" />
                              <span className="hidden sm:inline">Exportar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleDuplicateAndInvert(session, false)}
                              title="Duplicar sessão mantendo a mesma orelha"
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                const tpl = await saveProtocolAsTemplate({
                                  title: `Modelo — ${session.title}`,
                                  ear_side: session.ear_side,
                                  chief_complaint: session.chief_complaint,
                                  clinical_notes: session.clinical_notes,
                                  points: session.points,
                                });
                                notify(`Modelo "${tpl.title}" criado!`);
                              }}
                              title="Salvar pontos desta sessão como Protocolo Modelo"
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <BookmarkPlus className="h-3.5 w-3.5" />
                            </button>

                            {confirmDeleteSessionId === session.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteSession(session.id);
                                  setConfirmDeleteSessionId(null);
                                  notify('Sessão excluída.');
                                }}
                                className="rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                              >
                                Excluir?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSessionId(session.id)}
                                title="Excluir sessão"
                                className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Chips dos Pontos Aplicados */}
                        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
                          {session.points.map((pt, idx) => {
                            const stim = STIMULUS_META[pt.stimulus_type];
                            return (
                              <span
                                key={`${session.id}_${pt.point_id}_${idx}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-800"
                              >
                                <span style={{ color: stim.fillHex }}>{stim.symbol}</span>
                                <span className="font-semibold">{idx + 1}.</span>
                                <span>{pt.label}</span>
                                {pt.surface === 'internal' && (
                                  <span className="text-[10px] font-semibold text-amber-800">
                                    (Int)
                                  </span>
                                )}
                              </span>
                            );
                          })}
                          {session.points.length === 0 && (
                            <span className="text-[11px] italic text-slate-400">
                              Sem pontos marcados
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : selectedBucketId === UNASSIGNED_BUCKET_ID ? (
              <div className="mx-auto max-w-4xl space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h1 className="text-base font-bold text-slate-900">
                    Atendimentos Avulsos ({unassignedSessions.length})
                  </h1>
                  <p className="text-xs text-slate-500">
                    Sessões salvas rapidamente sem vínculo com paciente específico.
                  </p>
                </div>

                {unassignedSessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{session.title}</h3>
                      <p className="text-xs text-slate-500">
                        {formatBrDate(session.session_date)} • Orelha{' '}
                        {session.ear_side === 'right' ? 'Direita' : 'Esquerda'} •{' '}
                        {session.points.length} pontos
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenSessionOnMap(session)}
                        className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        Abrir no Mapa
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDuplicateAndInvert(session, true)}
                        className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                      >
                        Duplicar Invertendo Orelha
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSession(session.id)}
                        className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <Users className="h-10 w-10 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-600">
                  Selecione ou cadastre um paciente
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-400">
                  Todos os dados clínicos ficam salvos exclusivamente no banco local
                  (IndexedDB) do seu dispositivo.
                </p>
              </div>
            )}
          </main>
        </div>
      ) : (
        /* ABA 2: BIBLIOTECA DE PROTOCOLOS MODELO */
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar sm:p-6">
          <div className="mx-auto max-w-5xl">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-300"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{tpl.title}</h3>
                      <span className="shrink-0 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                        {tpl.points.length} pts
                      </span>
                    </div>

                    {tpl.chief_complaint && (
                      <p className="mt-1.5 text-xs font-medium text-slate-600">
                        {tpl.chief_complaint}
                      </p>
                    )}
                    {tpl.clinical_notes && (
                      <p className="mt-1 text-[11px] text-slate-400">{tpl.clinical_notes}</p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1">
                      {tpl.points.map((pt, i) => {
                        const stim = STIMULUS_META[pt.stimulus_type];
                        return (
                          <span
                            key={`${tpl.id}_${pt.point_id}_${i}`}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            <span style={{ color: stim.fillHex }}>{stim.symbol}</span>
                            {pt.label}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        applyTemplateToWorkspace(tpl);
                        navigate('/');
                      }}
                      className="flex-1 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      Aplicar no Mapa
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        loadSessionIntoWorkspace(tpl);
                        navigate('/');
                      }}
                      title="Editar pontos deste modelo"
                      className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Editar
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        await deleteSession(tpl.id);
                        notify('Modelo removido.');
                      }}
                      title="Excluir modelo"
                      className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar / Editar Paciente */}
      {patientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {patientModal.mode === 'create' ? 'Novo Paciente' : 'Editar Paciente'}
              </h3>
              <button
                type="button"
                onClick={() => setPatientModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSavePatientForm(e)} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nome do Paciente *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Ex.: João Silva"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  WhatsApp / Telefone (opcional)
                </label>
                <input
                  type="text"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="Ex.: (32) 99999-0000"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Observações Clínicas / Anamnese Resumida
                </label>
                <textarea
                  rows={3}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Ex.: Fascite plantar direita, hipertensão controlada, alergia a esparadrapo comum..."
                  className="w-full resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPatientModal(null)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  {patientModal.mode === 'create' ? 'Cadastrar Paciente' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal de Exportação A4 / PNG a partir do Histórico */}
      {exportSnapshot && (
        <ExportModal
          snapshot={exportSnapshot}
          onClose={() => setExportSnapshot(null)}
        />
      )}
    </div>
  );
};
