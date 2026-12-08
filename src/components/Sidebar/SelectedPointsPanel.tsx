import React from 'react';
import { MapPinPlus, MessageSquareText, Trash2, X } from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { STIMULUS_META, type StimulusType } from '../../types/clinical';

export const SelectedPointsPanel: React.FC = () => {
  const {
    selectedPoints,
    defaultStimulus,
    chiefComplaint,
    clinicalNotes,
    isFreePointMode,
    setDefaultStimulus,
    setChiefComplaint,
    setClinicalNotes,
    setIsFreePointMode,
    setHoveredPointId,
    setFocusedPointId,
    removePoint,
    updatePointStimulus,
    updatePointNote,
    clearProtocol,
  } = useWorkspaceStore();

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Cabeçalho de Pontos Marcados */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-3.5 py-3">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Pontos Marcados
          </h2>
          <p className="text-xs text-slate-500">
            {selectedPoints.length}{' '}
            {selectedPoints.length === 1 ? 'ponto selecionado' : 'pontos selecionados'}
          </p>
        </div>

        {selectedPoints.length > 0 && (
          <button
            type="button"
            onClick={clearProtocol}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
            title="Limpar todos os pontos marcados"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Limpar</span>
          </button>
        )}
      </div>

      {/* Seletor rápido de estímulo padrão para próximos cliques */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
        <span className="text-[11px] font-medium text-slate-600">Estímulo padrão:</span>
        <select
          value={defaultStimulus}
          onChange={(e) => setDefaultStimulus(e.target.value as StimulusType)}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:outline-none"
        >
          {(Object.keys(STIMULUS_META) as StimulusType[]).map((key) => (
            <option key={key} value={key}>
              {STIMULUS_META[key].symbol} {STIMULUS_META[key].shortLabel}
            </option>
          ))}
        </select>
      </div>

      {/* Lista Ordenada de Pontos do Protocolo */}
      <div className="flex-1 space-y-2 overflow-y-auto p-3 custom-scrollbar">
        {selectedPoints.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-center">
            <p className="text-xs font-medium text-slate-600">
              Nenhum ponto marcado neste protocolo.
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Clique nos pontos sobre a orelha ou selecione pela busca lateral.
            </p>
            <button
              type="button"
              onClick={() => setIsFreePointMode(!isFreePointMode)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              <MapPinPlus className="h-3.5 w-3.5" />
              <span>+ Ponto Livre</span>
            </button>
          </div>
        ) : (
          selectedPoints.map((pt, index) => {
            const stim = STIMULUS_META[pt.stimulus_type];
            return (
              <div
                key={pt.point_id}
                onMouseEnter={() => setHoveredPointId(pt.point_id)}
                onMouseLeave={() => setHoveredPointId(null)}
                onClick={() => setFocusedPointId(pt.point_id)}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 transition hover:border-teal-300 hover:bg-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: stim.fillHex }}
                    >
                      {index + 1}
                    </span>
                    <span className="truncate text-xs font-bold text-slate-900">
                      {pt.label}
                    </span>
                    {pt.surface === 'internal' && (
                      <span className="shrink-0 rounded bg-amber-100 px-1 py-0.2 text-[10px] font-semibold text-amber-900">
                        Int
                      </span>
                    )}
                    {pt.surface === 'posterior' && (
                      <span className="shrink-0 rounded bg-indigo-50 px-1 py-0.2 text-[10px] font-semibold text-indigo-700">
                        Verso
                      </span>
                    )}
                    {pt.is_custom && (
                      <span className="shrink-0 rounded bg-teal-100 px-1 py-0.2 text-[10px] font-semibold text-teal-800">
                        Livre
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removePoint(pt.point_id);
                    }}
                    className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Remover ${pt.label}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <select
                    value={pt.stimulus_type}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      updatePointStimulus(pt.point_id, e.target.value as StimulusType)
                    }
                    className="w-32 shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
                  >
                    {(Object.keys(STIMULUS_META) as StimulusType[]).map((key) => (
                      <option key={key} value={key}>
                        {STIMULUS_META[key].symbol} {STIMULUS_META[key].shortLabel}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={pt.note}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => updatePointNote(pt.point_id, e.target.value)}
                    placeholder="Nota opcional..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            );
          })
        )}

        {selectedPoints.length > 0 && (
          <button
            type="button"
            onClick={() => setIsFreePointMode(!isFreePointMode)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-teal-300 bg-teal-50/50 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50"
          >
            <MapPinPlus className="h-3.5 w-3.5" />
            <span>+ Adicionar Ponto Livre</span>
          </button>
        )}
      </div>

      {/* Notas Clínicas da Sessão */}
      <div className="border-t border-slate-200/80 bg-slate-50/70 p-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <MessageSquareText className="h-3.5 w-3.5 text-teal-700" />
          <span>Notas da Sessão</span>
        </div>
        <input
          type="text"
          value={chiefComplaint}
          onChange={(e) => setChiefComplaint(e.target.value)}
          placeholder="Queixa principal (ex.: fascite plantar, ansiedade)..."
          className="mb-1.5 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
        />
        <textarea
          rows={2}
          value={clinicalNotes}
          onChange={(e) => setClinicalNotes(e.target.value)}
          placeholder="Evolução clínica ou orientações ao paciente..."
          className="w-full resize-none rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
        />
      </div>
    </div>
  );
};
