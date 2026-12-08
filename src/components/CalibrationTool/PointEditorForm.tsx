import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save, Trash2, X } from 'lucide-react';
import {
  ANATOMICAL_ZONE_LABELS,
  BODY_SYSTEM_LABELS,
  type AnatomicalZone,
  type BodySystem,
  type CatalogPoint,
  type Coords2D,
  type LabelSide,
  type PointSurface,
} from '../../types/catalog';

interface PointEditorFormProps {
  point: CatalogPoint | null;
  isCreatingNew: boolean;
  existingIds: Set<string>;
  onSave: (point: CatalogPoint, wasNew: boolean) => Promise<void>;
  onUpdateCoordsLive: (coords: Coords2D) => void;
  onDelete: (pointId: string) => Promise<void>;
  onCancelNew: () => void;
}

function slugifyId(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

function parseCommaList(text: string): string[] {
  return text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function round3(v: number): number {
  const num = Number.isNaN(v) ? 0.5 : v;
  return Number(Math.max(0, Math.min(1, num)).toFixed(3));
}

export const PointEditorForm: React.FC<PointEditorFormProps> = ({
  point,
  isCreatingNew,
  existingIds,
  onSave,
  onUpdateCoordsLive,
  onDelete,
  onCancelNew,
}) => {
  const [id, setId] = useState('');
  const [idTouched, setIdTouched] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [surface, setSurface] = useState<PointSurface>('anterior');
  const [preferredSide, setPreferredSide] = useState<LabelSide | 'auto'>('auto');
  const [anatomicalZone, setAnatomicalZone] = useState<AnatomicalZone>('concha');
  const [anatomicalZoneLabel, setAnatomicalZoneLabel] = useState('Concha');
  const [bodySystem, setBodySystem] = useState<BodySystem>('orgaos_internos');
  const [coordX, setCoordX] = useState('0.500');
  const [coordY, setCoordY] = useState('0.500');
  const [aliasesText, setAliasesText] = useState('');
  const [bodyPartsText, setBodyPartsText] = useState('');
  const [indicationsText, setIndicationsText] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  // Carrega dados completos ao trocar de ponto selecionado
  useEffect(() => {
    if (!point) return;
    setId(point.id);
    setIdTouched(false);
    setName(point.name);
    setCode(point.code);
    setSurface(point.surface);
    setPreferredSide(point.preferred_label_side ?? 'auto');
    setAnatomicalZone(point.anatomical_zone);
    setAnatomicalZoneLabel(point.anatomical_zone_label);
    setBodySystem(point.body_system);
    setCoordX(point.coords_2d.x.toFixed(3));
    setCoordY(point.coords_2d.y.toFixed(3));
    setAliasesText(point.aliases.join(', '));
    setBodyPartsText(point.body_parts.join(', '));
    setIndicationsText(point.indications.join(', '));
    setClinicalNotes(point.clinical_notes);
    setConfirmDelete(false);
    setFormError(null);
  }, [point?.id, isCreatingNew]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mantém inputs X/Y sincronizados em tempo real quando o usuário arrasta o pino no SVG
  useEffect(() => {
    if (!point) return;
    setCoordX(point.coords_2d.x.toFixed(3));
    setCoordY(point.coords_2d.y.toFixed(3));
  }, [point?.coords_2d.x, point?.coords_2d.y]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!point) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-semibold text-slate-700">Nenhum ponto selecionado</p>
        <p className="mt-1 text-xs text-slate-500">
          Clique em um ponto na lista à esquerda ou diretamente sobre a orelha para calibrar sua
          posição e editar seus metadados clínicos.
        </p>
      </div>
    );
  }

  const handleNameChange = (val: string) => {
    setName(val);
    if (isCreatingNew && !idTouched) {
      const baseSlug = slugifyId(val) || 'novo_ponto';
      let candidate = baseSlug;
      let counter = 2;
      while (existingIds.has(candidate)) {
        candidate = `${baseSlug}_${counter++}`;
      }
      setId(candidate);
    }
  };

  const handleZoneChange = (zone: AnatomicalZone) => {
    setAnatomicalZone(zone);
    setAnatomicalZoneLabel(ANATOMICAL_ZONE_LABELS[zone] ?? zone);
  };

  const handleCoordInputBlur = () => {
    const nx = round3(parseFloat(coordX));
    const ny = round3(parseFloat(coordY));
    setCoordX(nx.toFixed(3));
    setCoordY(ny.toFixed(3));
    onUpdateCoordsLive({ x: nx, y: ny });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = name.trim();
    const cleanId = slugifyId(id) || slugifyId(cleanName);

    if (!cleanName) {
      setFormError('Informe o nome do ponto.');
      return;
    }
    if (!cleanId) {
      setFormError('Informe um identificador (ID) válido.');
      return;
    }
    if (isCreatingNew && existingIds.has(cleanId)) {
      setFormError(`Já existe um ponto no catálogo com o ID "${cleanId}".`);
      return;
    }

    const nx = round3(parseFloat(coordX));
    const ny = round3(parseFloat(coordY));

    const updatedPoint: CatalogPoint = {
      id: isCreatingNew ? cleanId : point.id,
      code: code.trim() || 'PT',
      name: cleanName,
      aliases: parseCommaList(aliasesText),
      anatomical_zone: anatomicalZone,
      anatomical_zone_label:
        anatomicalZoneLabel.trim() || ANATOMICAL_ZONE_LABELS[anatomicalZone],
      body_system: bodySystem,
      body_parts: parseCommaList(bodyPartsText),
      indications: parseCommaList(indicationsText),
      surface,
      coords_2d: { x: nx, y: ny },
      coords_3d: point.coords_3d ?? null,
      preferred_label_side: preferredSide === 'auto' ? undefined : preferredSide,
      clinical_notes: clinicalNotes.trim(),
    };

    await onSave(updatedPoint, isCreatingNew);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col bg-white">
      {/* Cabeçalho do Editor */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
            {isCreatingNew ? 'Novo Ponto no Catálogo' : 'Editor de Ponto'}
          </span>
          <h2 className="truncate text-sm font-bold text-slate-900">
            {name.trim() || 'Sem nome'}
          </h2>
        </div>

        {isCreatingNew && (
          <button
            type="button"
            onClick={onCancelNew}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            title="Cancelar criação"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Campos do Formulário */}
      <div className="flex-1 space-y-3.5 overflow-y-auto p-4 custom-scrollbar">
        {formError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {formError}
          </div>
        )}

        {/* Coordenadas Normalizadas X e Y (3 casas decimais) */}
        <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-900">
              Coordenadas Normalizadas [0..1]
            </span>
            <span className="font-mono text-[10px] text-teal-700">3 casas decimais</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-0.5 block text-[11px] font-semibold text-slate-600">
                Eixo X (Horizontal)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                max="1"
                value={coordX}
                onChange={(e) => {
                  setCoordX(e.target.value);
                  const parsed = parseFloat(e.target.value);
                  if (!Number.isNaN(parsed)) {
                    onUpdateCoordsLive({ x: round3(parsed), y: round3(parseFloat(coordY)) });
                  }
                }}
                onBlur={handleCoordInputBlur}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[11px] font-semibold text-slate-600">
                Eixo Y (Vertical)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                max="1"
                value={coordY}
                onChange={(e) => {
                  setCoordY(e.target.value);
                  const parsed = parseFloat(e.target.value);
                  if (!Number.isNaN(parsed)) {
                    onUpdateCoordsLive({ x: round3(parseFloat(coordX)), y: round3(parsed) });
                  }
                }}
                onBlur={handleCoordInputBlur}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Nome & Código */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nome do Ponto *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Ex.: Vesícula Biliar"
              className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Código
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="CO11"
              className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        {/* ID único (editável apenas ao criar novo ponto) */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            ID Único (point_id)
          </label>
          <input
            type="text"
            value={id}
            readOnly={!isCreatingNew}
            onChange={(e) => {
              setIdTouched(true);
              setId(e.target.value);
            }}
            className={`w-full rounded-xl border px-3 py-1.5 font-mono text-xs ${
              isCreatingNew
                ? 'border-slate-300 bg-white text-slate-900 focus:border-teal-600 focus:outline-none'
                : 'border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed'
            }`}
          />
        </div>

        {/* Face / Profundidade & Lado Preferencial do Rótulo */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Face / Superfície
            </label>
            <select
              value={surface}
              onChange={(e) => setSurface(e.target.value as PointSurface)}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="anterior">Anterior (Superficial)</option>
              <option value="internal">Interno / Oculto</option>
              <option value="posterior">Posterior (Verso)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Coluna Linha-Guia
            </label>
            <select
              value={preferredSide}
              onChange={(e) => setPreferredSide(e.target.value as LabelSide | 'auto')}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              <option value="auto">Automático (por X)</option>
              <option value="left">Esquerda</option>
              <option value="right">Direita</option>
            </select>
          </div>
        </div>

        {/* Sistema Corporal & Zona Anatômica */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Sistema Corporal
            </label>
            <select
              value={bodySystem}
              onChange={(e) => setBodySystem(e.target.value as BodySystem)}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              {(Object.keys(BODY_SYSTEM_LABELS) as BodySystem[]).map((sys) => (
                <option key={sys} value={sys}>
                  {BODY_SYSTEM_LABELS[sys]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Zona Anatômica
            </label>
            <select
              value={anatomicalZone}
              onChange={(e) => handleZoneChange(e.target.value as AnatomicalZone)}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              {(Object.keys(ANATOMICAL_ZONE_LABELS) as AnatomicalZone[]).map((z) => (
                <option key={z} value={z}>
                  {ANATOMICAL_ZONE_LABELS[z]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Rótulo Específico da Subzona
          </label>
          <input
            type="text"
            value={anatomicalZoneLabel}
            onChange={(e) => setAnatomicalZoneLabel(e.target.value)}
            placeholder="Ex.: Ramo Superior da Antélice"
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
          />
        </div>

        {/* Sinônimos, Partes do Corpo e Indicações */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Sinônimos / Aliases (separados por vírgula)
          </label>
          <input
            type="text"
            value={aliasesText}
            onChange={(e) => setAliasesText(e.target.value)}
            placeholder="Ex.: Calcanhar, Esporão, Fascite"
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Partes do Corpo Relacionadas (vírgula)
          </label>
          <input
            type="text"
            value={bodyPartsText}
            onChange={(e) => setBodyPartsText(e.target.value)}
            placeholder="Ex.: pé, calcanhar, membro inferior"
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Indicações Clínicas / Sintomas (vírgula)
          </label>
          <input
            type="text"
            value={indicationsText}
            onChange={(e) => setIndicationsText(e.target.value)}
            placeholder="Ex.: ansiedade, insônia, dor aguda"
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Notas Clínicas / Localização Anatômica
          </label>
          <textarea
            rows={3}
            value={clinicalNotes}
            onChange={(e) => setClinicalNotes(e.target.value)}
            placeholder="Descrição anatômica e dicas clínicas do ponto..."
            className="w-full resize-none rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Rodapé de Ações */}
      <div className="border-t border-slate-200 bg-slate-50 p-3">
        {savedToast && (
          <div className="mb-2 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Salvo no IndexedDB local!</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          {!isCreatingNew ? (
            confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void onDelete(point.id)}
                  className="rounded-xl bg-rose-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Confirmar Exclusão
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-xl px-2 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Excluir</span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={onCancelNew}
              className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200"
            >
              Cancelar
            </button>
          )}

          <button
            type="submit"
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{isCreatingNew ? 'Criar Ponto' : 'Salvar Metadados'}</span>
          </button>
        </div>
      </div>
    </form>
  );
};
