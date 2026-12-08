import React, { useState } from 'react';
import { MapPinPlus, X } from 'lucide-react';
import type { Coords2D, EarFace, PointSurface } from '../../types/catalog';
import { STIMULUS_META, type StimulusType } from '../../types/clinical';

interface FreePointModalProps {
  coords: Coords2D;
  activeFace: EarFace;
  defaultStimulus: StimulusType;
  onConfirm: (data: {
    label: string;
    surface: PointSurface;
    stimulus_type: StimulusType;
    note: string;
  }) => void;
  onCancel: () => void;
}

export const FreePointModal: React.FC<FreePointModalProps> = ({
  coords,
  activeFace,
  defaultStimulus,
  onConfirm,
  onCancel,
}) => {
  const [label, setLabel] = useState('');
  const [surface, setSurface] = useState<PointSurface>(
    activeFace === 'posterior' ? 'posterior' : 'anterior'
  );
  const [stimulus, setStimulus] = useState<StimulusType>(defaultStimulus);
  const [note, setNote] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      label: label.trim() || 'Ponto Livre',
      surface,
      stimulus_type: stimulus,
      note: note.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <MapPinPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Novo Ponto Livre</h3>
              <p className="text-xs text-slate-500">
                Coordenada normalizada: ({coords.x.toFixed(3)}, {coords.y.toFixed(3)})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fechar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nome do Ponto *
            </label>
            <input
              type="text"
              autoFocus
              required
              placeholder="Ex.: Ponto Ashi Cervical, Alergia..."
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Profundidade / Face
              </label>
              <select
                value={surface}
                onChange={(e) => setSurface(e.target.value as PointSurface)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {activeFace === 'anterior' ? (
                  <>
                    <option value="anterior">Superficial (Anterior)</option>
                    <option value="internal">Interno / Oculto</option>
                  </>
                ) : (
                  <option value="posterior">Posterior (Verso)</option>
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Tipo de Estímulo
              </label>
              <select
                value={stimulus}
                onChange={(e) => setStimulus(e.target.value as StimulusType)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {(Object.keys(STIMULUS_META) as StimulusType[]).map((key) => (
                  <option key={key} value={key}>
                    {STIMULUS_META[key].symbol} {STIMULUS_META[key].shortLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Observação Clínica (opcional)
            </label>
            <input
              type="text"
              placeholder="Ex.: Sensível à palpação com apalpador"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
            >
              Adicionar ao Mapa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
