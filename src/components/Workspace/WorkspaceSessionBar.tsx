import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  FileOutput,
  FilePlus2,
  Save,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { ExportModal } from '../ExportModal/ExportModal';

export const WorkspaceSessionBar: React.FC = () => {
  const {
    patients,
    sessions,
    createOrUpdatePatient,
    saveClinicalSession,
    saveProtocolAsTemplate,
  } = useAppStore();

  const {
    activeSessionId,
    activePatientId,
    patientName,
    sessionTitle,
    sessionDate,
    earSide,
    activeFace,
    selectedPoints,
    chiefComplaint,
    clinicalNotes,
    isEditingTemplate,
    isDirty,
    setActivePatient,
    setSessionTitle,
    setSessionDate,
    startNewSession,
    applyTemplateToWorkspace,
    markWorkspaceSaved,
  } = useWorkspaceStore();

  const [showQuickPatientModal, setShowQuickPatientModal] = useState(false);
  const [newPatName, setNewPatName] = useState('');
  const [newPatPhone, setNewPatPhone] = useState('');

  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [showExportModal, setShowExportModal] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  const templates = useMemo(
    () => sessions.filter((s) => s.is_template),
    [sessions]
  );

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const handlePatientSelect = (val: string) => {
    if (val === '__new__') {
      setShowQuickPatientModal(true);
      return;
    }
    if (!val) {
      setActivePatient(null, 'Atendimento Avulso');
      return;
    }
    const found = patients.find((p) => p.id === val);
    setActivePatient(val, found?.name ?? 'Paciente');
  };

  const handleSaveSession = async () => {
    const saved = await saveClinicalSession({
      id: activeSessionId,
      patient_id: isEditingTemplate ? null : activePatientId,
      title: sessionTitle,
      is_template: isEditingTemplate,
      session_date: sessionDate,
      ear_side: earSide,
      chief_complaint: chiefComplaint,
      clinical_notes: clinicalNotes,
      points: selectedPoints,
    });
    markWorkspaceSaved(saved);
    notify(
      isEditingTemplate
        ? `Modelo "${saved.title}" atualizado!`
        : 'Sessão salva no histórico local!'
    );
  };

  const handleQuickCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPatName.trim()) return;
    const created = await createOrUpdatePatient({
      name: newPatName,
      phone: newPatPhone,
    });
    setActivePatient(created.id, created.name);
    setNewPatName('');
    setNewPatPhone('');
    setShowQuickPatientModal(false);
    notify(`Paciente "${created.name}" cadastrado e vinculado!`);
  };

  const handleSaveAsTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim()) return;
    const tpl = await saveProtocolAsTemplate({
      title: templateName,
      ear_side: earSide,
      chief_complaint: chiefComplaint,
      clinical_notes: clinicalNotes,
      points: selectedPoints,
    });
    setTemplateName('');
    setShowTemplateModal(false);
    notify(`Modelo "${tpl.title}" salvo na biblioteca!`);
  };

  return (
    <>
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/95 px-3 py-1.5 text-xs">
        {/* Esquerda: Paciente + Título da Sessão + Data */}
        <div className="flex flex-wrap items-center gap-1.5">
          {!isEditingTemplate ? (
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 shadow-sm">
              <UserRound className="h-3.5 w-3.5 shrink-0 text-teal-700" />
              <select
                aria-label="Selecionar paciente do atendimento"
                value={activePatientId ?? ''}
                onChange={(e) => handlePatientSelect(e.target.value)}
                className="max-w-[155px] bg-transparent text-xs font-semibold text-slate-800 focus:outline-none sm:max-w-[190px]"
              >
                <option value="">Atendimento Avulso</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value="__new__">+ Cadastrar novo paciente...</option>
              </select>

              <button
                type="button"
                onClick={() => setShowQuickPatientModal(true)}
                title="Cadastro rápido de paciente"
                className="rounded-md p-0.5 text-teal-700 hover:bg-teal-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <span className="rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
              Editando Protocolo Modelo
            </span>
          )}

          <input
            type="text"
            value={sessionTitle}
            onChange={(e) => setSessionTitle(e.target.value)}
            placeholder="Título da sessão..."
            aria-label="Título da sessão"
            className="w-36 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 shadow-sm focus:border-teal-600 focus:outline-none sm:w-48"
          />

          {!isEditingTemplate && (
            <input
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              aria-label="Data da sessão"
              className="hidden rounded-xl border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 shadow-sm focus:border-teal-600 focus:outline-none md:inline-block"
            />
          )}
        </div>

        {/* Direita: Aplicar Modelo, Salvar como Modelo, Nova Sessão e Salvar Sessão */}
        <div className="flex items-center gap-1.5">
          {templates.length > 0 && (
            <div className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 shadow-sm sm:flex">
              <BookOpen className="h-3.5 w-3.5 text-teal-700" />
              <select
                aria-label="Aplicar protocolo modelo"
                value=""
                onChange={(e) => {
                  const tpl = templates.find((t) => t.id === e.target.value);
                  if (tpl) {
                    applyTemplateToWorkspace(tpl);
                    notify(`Modelo "${tpl.title}" aplicado!`);
                  }
                }}
                className="max-w-[140px] bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
              >
                <option value="">Aplicar Modelo...</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.points.length})
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedPoints.length > 0 && !isEditingTemplate && (
            <button
              type="button"
              onClick={() => {
                setTemplateName(
                  sessionTitle && sessionTitle !== 'Sessão 01' && sessionTitle !== 'Nova Sessão'
                    ? sessionTitle
                    : ''
                );
                setShowTemplateModal(true);
              }}
              title="Salvar pontos atuais como Protocolo Modelo reutilizável"
              className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-100 xl:inline-flex"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-teal-700" />
              <span>Salvar Modelo</span>
            </button>
          )}

          {(activeSessionId || selectedPoints.length > 0) && (
            <button
              type="button"
              onClick={() => {
                const currentPat = patients.find((p) => p.id === activePatientId);
                startNewSession(
                  currentPat ? { id: currentPat.id, name: currentPat.name } : null
                );
              }}
              title="Iniciar uma nova ficha/sessão em branco"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-100"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Nova</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleSaveSession()}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition ${
              isDirty || !activeSessionId
                ? 'bg-teal-700 hover:bg-teal-800'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            <Save className="h-3.5 w-3.5" />
            <span>
              {activeSessionId
                ? isDirty
                  ? 'Atualizar'
                  : 'Salvo'
                : 'Salvar'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            title="Exportar protocolo em PDF A4 vetorial ou Imagem PNG"
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 shadow-sm hover:bg-teal-100"
          >
            <FileOutput className="h-3.5 w-3.5 text-teal-700" />
            <span>Exportar</span>
          </button>
        </div>
      </div>

      {/* Toast flutuante */}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-14 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{toast}</span>
        </div>
      )}

      {/* Modal Rápido: Novo Paciente */}
      {showQuickPatientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Cadastro Rápido de Paciente</h3>
              <button
                type="button"
                onClick={() => setShowQuickPatientModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleQuickCreatePatient(e)} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newPatName}
                  onChange={(e) => setNewPatName(e.target.value)}
                  placeholder="Ex.: Maria Oliveira"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  WhatsApp / Telefone (opcional)
                </label>
                <input
                  type="text"
                  value={newPatPhone}
                  onChange={(e) => setNewPatPhone(e.target.value)}
                  placeholder="Ex.: (11) 99999-0000"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowQuickPatientModal(false)}
                  className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Cadastrar e Vincular
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Rápido: Salvar como Protocolo Modelo */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Salvar Protocolo Modelo</h3>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveAsTemplate(e)} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nome do Modelo *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="Ex.: Protocolo Fascite Plantar"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Salvará os {selectedPoints.length} pontos marcados e estímulos para reutilização
                  em 1 clique.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  className="rounded-xl px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Salvar Modelo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal de Exportação Profissional PDF A4 / PNG */}
      {showExportModal && (
        <ExportModal
          snapshot={{
            patientName:
              activePatientId
                ? patients.find((p) => p.id === activePatientId)?.name ?? patientName
                : patientName,
            sessionTitle,
            sessionDate,
            earSide,
            activeFace,
            points: selectedPoints,
            chiefComplaint,
            clinicalNotes,
          }}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </>
  );
};
