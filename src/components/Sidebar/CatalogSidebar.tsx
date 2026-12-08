import React, { useMemo, useState } from 'react';
import { Check, Filter, Search, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import {
  ANATOMICAL_ZONE_LABELS,
  BODY_SYSTEM_LABELS,
  type AnatomicalZone,
  type BodySystem,
  type CatalogPoint,
} from '../../types/catalog';
import { createCatalogSearcher } from '../../utils/search';

const SYSTEM_FILTER_OPTIONS: Array<{ value: BodySystem | 'all'; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'pontos_mestres', label: 'Mestres' },
  { value: 'musculoesqueletico', label: 'Musculoesquelético' },
  { value: 'orgaos_internos', label: 'Órgãos' },
  { value: 'sistema_nervoso', label: 'Sist. Nervoso' },
  { value: 'endocrino_metabolico', label: 'Endócrino' },
];

export const CatalogSidebar: React.FC = () => {
  const { catalogPoints, isLoadingCatalog, catalogError } = useAppStore();
  const { selectedPoints, toggleCatalogPoint, setHoveredPointId } = useWorkspaceStore();

  const [query, setQuery] = useState('');
  const [bodySystem, setBodySystem] = useState<BodySystem | 'all'>('all');
  const [anatomicalZone, setAnatomicalZone] = useState<AnatomicalZone | 'all'>('all');
  const [showZoneSelect, setShowZoneSelect] = useState(false);

  const selectedIds = useMemo(
    () => new Set(selectedPoints.map((p) => p.point_id)),
    [selectedPoints]
  );

  const searcher = useMemo(() => createCatalogSearcher(catalogPoints), [catalogPoints]);

  const filteredPoints = useMemo(
    () =>
      searcher({
        query,
        bodySystem,
        anatomicalZone,
      }),
    [searcher, query, bodySystem, anatomicalZone]
  );

  // Agrupamento por Sistema do Corpo quando não há busca ativa para facilitar navegação clínica
  const groupedPoints = useMemo(() => {
    if (query.trim().length > 0) {
      return [{ groupTitle: `Resultados (${filteredPoints.length})`, items: filteredPoints }];
    }

    const groups = new Map<BodySystem, CatalogPoint[]>();
    for (const pt of filteredPoints) {
      const list = groups.get(pt.body_system) ?? [];
      list.push(pt);
      groups.set(pt.body_system, list);
    }

    return Array.from(groups.entries()).map(([sys, items]) => ({
      groupTitle: BODY_SYSTEM_LABELS[sys] ?? sys,
      items,
    }));
  }, [filteredPoints, query]);

  const availableZones = useMemo(() => {
    const zones = new Set<AnatomicalZone>();
    for (const pt of catalogPoints) {
      zones.add(pt.anatomical_zone);
    }
    return Array.from(zones);
  }, [catalogPoints]);

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Barra de Pesquisa Fuzzy sem Acentos */}
      <div className="border-b border-slate-200/80 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar ponto, corpo ou sintoma (ex: calcaneo, ansiedade)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              aria-label="Limpar busca"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Filtros Rápidos por Sistema + Toggle de Zona Anatômica */}
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
          {SYSTEM_FILTER_OPTIONS.map((opt) => {
            const active = bodySystem === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setBodySystem(opt.value)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowZoneSelect(!showZoneSelect)}
            className={`ml-auto shrink-0 inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition ${
              anatomicalZone !== 'all' || showZoneSelect
                ? 'border-teal-300 bg-teal-50 text-teal-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
            title="Filtrar por zona anatômica da orelha"
          >
            <Filter className="h-3 w-3" />
            <span>Zona</span>
          </button>
        </div>

        {showZoneSelect && (
          <div className="mt-2">
            <select
              value={anatomicalZone}
              onChange={(e) => setAnatomicalZone(e.target.value as AnatomicalZone | 'all')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
            >
              <option value="all">Todas as zonas anatômicas da orelha</option>
              {availableZones.map((zone) => (
                <option key={zone} value={zone}>
                  {ANATOMICAL_ZONE_LABELS[zone] ?? zone}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Lista de Resultados */}
      <div className="flex-1 overflow-y-auto p-2.5 custom-scrollbar">
        {isLoadingCatalog && (
          <div className="py-8 text-center text-xs text-slate-500">
            Carregando catálogo anatômico...
          </div>
        )}

        {catalogError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            {catalogError}
          </div>
        )}

        {!isLoadingCatalog && !catalogError && filteredPoints.length === 0 && (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-slate-600">Nenhum ponto encontrado</p>
            <p className="mt-1 text-xs text-slate-400">
              Tente outro termo ou use o botão &ldquo;+ Ponto Livre&rdquo; no mapa.
            </p>
          </div>
        )}

        <div className="space-y-4">
          {groupedPoints.map((group) => (
            <div key={group.groupTitle}>
              <h3 className="mb-1.5 px-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {group.groupTitle}
              </h3>
              <div className="space-y-1">
                {group.items.map((pt) => {
                  const isChecked = selectedIds.has(pt.id);
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => toggleCatalogPoint(pt)}
                      onMouseEnter={() => setHoveredPointId(pt.id)}
                      onMouseLeave={() => setHoveredPointId(null)}
                      className={`group flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left transition ${
                        isChecked
                          ? 'border-teal-300 bg-teal-50/75 shadow-sm'
                          : 'border-transparent bg-white hover:border-slate-200 hover:bg-slate-50/90'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                          isChecked
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-300 bg-white group-hover:border-teal-500'
                        }`}
                      >
                        {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-slate-900">
                            {pt.name}
                          </span>
                          {pt.surface === 'internal' && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-semibold text-amber-900">
                              Interno
                            </span>
                          )}
                          {pt.surface === 'posterior' && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.2 text-[10px] font-semibold text-indigo-700">
                              Verso
                            </span>
                          )}
                          <span className="ml-auto text-[10px] font-semibold text-slate-400">
                            {pt.code}
                          </span>
                        </div>

                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {pt.anatomical_zone_label} • {pt.indications.slice(0, 3).join(', ')}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
