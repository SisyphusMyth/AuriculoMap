import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Plus,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { CatalogPoint, PointSurface } from '../../types/catalog';
import { createCatalogSearcher } from '../../utils/search';

interface CalibrationCatalogListProps {
  points: CatalogPoint[];
  schoolName: string;
  selectedPointId: string | null;
  onSelectPoint: (point: CatalogPoint) => void;
  onStartCreateNew: () => void;
  onExportJson: () => Promise<void>;
  onImportJson: (file: File) => Promise<void>;
  onResetDefault: () => Promise<void>;
  onChangeSchoolName: (school: string) => Promise<void>;
}

type SurfaceFilter = 'all' | PointSurface;

export const CalibrationCatalogList: React.FC<CalibrationCatalogListProps> = ({
  points,
  schoolName,
  selectedPointId,
  onSelectPoint,
  onStartCreateNew,
  onExportJson,
  onImportJson,
  onResetDefault,
  onChangeSchoolName,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState('');
  const [surfaceFilter, setSurfaceFilter] = useState<SurfaceFilter>('all');
  const [schoolInput, setSchoolInput] = useState(schoolName);
  const [confirmReset, setConfirmReset] = useState(false);

  React.useEffect(() => {
    setSchoolInput(schoolName);
  }, [schoolName]);

  const searcher = useMemo(() => createCatalogSearcher(points), [points]);

  const filteredPoints = useMemo(() => {
    const base = searcher({
      query,
      bodySystem: 'all',
      anatomicalZone: 'all',
    });
    if (surfaceFilter === 'all') return base;
    return base.filter((p) => p.surface === surfaceFilter);
  }, [searcher, query, surfaceFilter]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await onImportJson(file);
  };

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Ações Globais do Arquivo points_catalog.json */}
      <div className="space-y-2.5 border-b border-slate-200 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Escola / Referência do Catálogo
            </label>
            <input
              type="text"
              value={schoolInput}
              onChange={(e) => setSchoolInput(e.target.value)}
              onBlur={() => void onChangeSchoolName(schoolInput)}
              className="mt-0.5 w-full truncate rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={onStartCreateNew}
            className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Novo</span>
          </button>
        </div>

        {/* Botões Exportar / Importar / Restaurar */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => void onExportJson()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
            title="Baixar arquivo points_catalog.json atualizado"
          >
            <Download className="h-3.5 w-3.5 text-teal-700" />
            <span>Exportar JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Importar um arquivo points_catalog.json existente"
          >
            <Upload className="h-3.5 w-3.5 text-slate-600" />
            <span>Importar JSON</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
        </div>

        {/* Busca + Filtro por Superfície */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar ponto ou código..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
          {(
            [
              { value: 'all', label: 'Todos' },
              { value: 'anterior', label: 'Frente' },
              { value: 'internal', label: 'Internos' },
              { value: 'posterior', label: 'Verso' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setSurfaceFilter(tab.value)}
              className={`rounded-lg py-1 transition ${
                surfaceFilter === tab.value
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Pontos com Coordenadas */}
      <div className="flex-1 space-y-1 overflow-y-auto p-2 custom-scrollbar">
        {filteredPoints.map((pt) => {
          const isSelected = pt.id === selectedPointId;
          return (
            <button
              key={pt.id}
              type="button"
              onClick={() => onSelectPoint(pt)}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                isSelected
                  ? 'border-teal-400 bg-teal-50/90 shadow-sm'
                  : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-bold text-slate-900">
                    {pt.name}
                  </span>
                  {pt.surface === 'internal' && (
                    <span className="shrink-0 rounded bg-amber-100 px-1 py-0.2 text-[9px] font-bold text-amber-900">
                      Int
                    </span>
                  )}
                  {pt.surface === 'posterior' && (
                    <span className="shrink-0 rounded bg-indigo-50 px-1 py-0.2 text-[9px] font-bold text-indigo-700">
                      Verso
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-slate-500">
                  {pt.code} • {pt.anatomical_zone_label}
                </p>
              </div>

              <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                {pt.coords_2d.x.toFixed(3)}, {pt.coords_2d.y.toFixed(3)}
              </span>
            </button>
          );
        })}

        {filteredPoints.length === 0 && (
          <p className="py-8 text-center text-xs text-slate-400">
            Nenhum ponto corresponde ao filtro atual.
          </p>
        )}
      </div>

      {/* Rodapé de Restauração Segura */}
      <div className="border-t border-slate-200 bg-slate-50/80 px-3 py-2.5">
        {confirmReset ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-amber-900">
              Restaurar catálogo de fábrica?
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={async () => {
                  await onResetDefault();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
              >
                Sim, restaurar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200"
              >
                Não
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restaurar Catálogo Padrão</span>
          </button>
        )}
      </div>
    </div>
  );
};
