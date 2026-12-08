import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Crosshair, List, SlidersHorizontal } from 'lucide-react';
import { CalibrationCanvas } from '../components/CalibrationTool/CalibrationCanvas';
import { CalibrationCatalogList } from '../components/CalibrationTool/CalibrationCatalogList';
import { PointEditorForm } from '../components/CalibrationTool/PointEditorForm';
import { useAppStore } from '../store/useAppStore';
import type { CatalogPoint, Coords2D, EarFace } from '../types/catalog';

interface UndoEntry {
  pointId: string;
  previousCoords: Coords2D;
}

type MobileCalibrationTab = 'list' | 'canvas' | 'form';

export const CalibrationPage: React.FC = () => {
  const {
    catalog,
    catalogPoints,
    upsertCatalogPoint,
    updateCatalogPointCoords,
    deleteCatalogPoint,
    exportCatalogToFile,
    importCatalogFromFile,
    resetCatalogToDefault,
    updateCatalogSchool,
  } = useAppStore();

  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [activeFace, setActiveFace] = useState<EarFace>('anterior');
  const [draftNewPoint, setDraftNewPoint] = useState<CatalogPoint | null>(null);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileCalibrationTab>('canvas');

  // Seleciona automaticamente o primeiro ponto ao abrir a tela
  useEffect(() => {
    if (!selectedPointId && !draftNewPoint && catalogPoints.length > 0) {
      setSelectedPointId(catalogPoints[0].id);
    }
  }, [catalogPoints, selectedPointId, draftNewPoint]);

  const showBanner = (msg: string, isError = false) => {
    if (isError) {
      setErrorMessage(msg);
      setTimeout(() => setErrorMessage(null), 4000);
    } else {
      setStatusMessage(msg);
      setTimeout(() => setStatusMessage(null), 2600);
    }
  };

  const existingIds = useMemo(
    () => new Set(catalogPoints.map((p) => p.id)),
    [catalogPoints]
  );

  // Inclui eventual rascunho de novo ponto no palco para permitir arrastá-lo antes de salvar
  const displayedPoints = useMemo(() => {
    if (!draftNewPoint) return catalogPoints;
    return [...catalogPoints, draftNewPoint];
  }, [catalogPoints, draftNewPoint]);

  const activePoint: CatalogPoint | null = useMemo(() => {
    if (draftNewPoint) return draftNewPoint;
    return catalogPoints.find((p) => p.id === selectedPointId) ?? null;
  }, [draftNewPoint, catalogPoints, selectedPointId]);

  const handleSelectCatalogPoint = (pt: CatalogPoint) => {
    setDraftNewPoint(null);
    setSelectedPointId(pt.id);
    setActiveFace(pt.surface === 'posterior' ? 'posterior' : 'anterior');
    if (mobileTab === 'list') {
      setMobileTab('canvas');
    }
  };

  const handleSelectPointFromCanvas = (pointId: string) => {
    if (draftNewPoint && pointId === draftNewPoint.id) return;
    setDraftNewPoint(null);
    setSelectedPointId(pointId);
  };

  const handleStartCreateNew = () => {
    const tempPoint: CatalogPoint = {
      id: 'novo_ponto',
      code: `PT${catalogPoints.length + 1}`,
      name: 'Novo Ponto',
      aliases: [],
      anatomical_zone: activeFace === 'posterior' ? 'posterior' : 'concha',
      anatomical_zone_label:
        activeFace === 'posterior' ? 'Face Posterior' : 'Cavidade da Concha',
      body_system: 'outros',
      body_parts: [],
      indications: [],
      surface: activeFace === 'posterior' ? 'posterior' : 'anterior',
      coords_2d: { x: 0.5, y: 0.5 },
      coords_3d: null,
      clinical_notes: '',
    };
    setDraftNewPoint(tempPoint);
    setSelectedPointId(tempPoint.id);
    setMobileTab('form');
  };

  const handleCommitCoords = useCallback(
    async (pointId: string, coords: Coords2D) => {
      if (draftNewPoint && pointId === draftNewPoint.id) {
        setDraftNewPoint({ ...draftNewPoint, coords_2d: coords });
        return;
      }

      const prev = catalogPoints.find((p) => p.id === pointId);
      if (
        prev &&
        (prev.coords_2d.x !== coords.x || prev.coords_2d.y !== coords.y)
      ) {
        setUndoStack((stack) => [
          ...stack.slice(-24),
          { pointId, previousCoords: { ...prev.coords_2d } },
        ]);
      }

      await updateCatalogPointCoords(pointId, coords);
    },
    [draftNewPoint, catalogPoints, updateCatalogPointCoords]
  );

  const handleUndo = useCallback(async () => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((stack) => stack.slice(0, -1));
    await updateCatalogPointCoords(last.pointId, last.previousCoords);
    setSelectedPointId(last.pointId);
    showBanner('Posição anterior restaurada.');
  }, [undoStack, updateCatalogPointCoords]);

  const handleSavePointForm = async (point: CatalogPoint, wasNew: boolean) => {
    await upsertCatalogPoint(point);
    setDraftNewPoint(null);
    setSelectedPointId(point.id);
    setActiveFace(point.surface === 'posterior' ? 'posterior' : 'anterior');
    showBanner(
      wasNew
        ? `Ponto "${point.name}" adicionado ao catálogo local.`
        : `Metadados de "${point.name}" atualizados.`
    );
  };

  const handleDeletePoint = async (pointId: string) => {
    const target = catalogPoints.find((p) => p.id === pointId);
    await deleteCatalogPoint(pointId);
    setDraftNewPoint(null);
    const remaining = catalogPoints.filter((p) => p.id !== pointId);
    setSelectedPointId(remaining[0]?.id ?? null);
    showBanner(`Ponto "${target?.name ?? pointId}" removido do catálogo.`);
  };

  const handleExport = async () => {
    try {
      await exportCatalogToFile();
      showBanner('Arquivo points_catalog.json exportado com sucesso!');
    } catch (err) {
      showBanner(
        err instanceof Error ? err.message : 'Erro ao exportar catálogo.',
        true
      );
    }
  };

  const handleImport = async (file: File) => {
    try {
      const total = await importCatalogFromFile(file);
      setDraftNewPoint(null);
      setUndoStack([]);
      showBanner(`Catálogo importado com sucesso (${total} pontos carregados)!`);
    } catch (err) {
      showBanner(
        err instanceof Error ? err.message : 'Falha ao importar JSON.',
        true
      );
    }
  };

  const handleResetDefault = async () => {
    try {
      await resetCatalogToDefault();
      setDraftNewPoint(null);
      setUndoStack([]);
      showBanner('Catálogo restaurado para o padrão original.');
    } catch (err) {
      showBanner(
        err instanceof Error ? err.message : 'Falha ao restaurar catálogo.',
        true
      );
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden">
      {/* Notificações flutuantes discretas */}
      {(statusMessage || errorMessage) && (
        <div
          className={`pointer-events-none absolute left-1/2 top-3 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-md ${
            errorMessage
              ? 'border-rose-300 bg-rose-600 text-white'
              : 'border-emerald-300 bg-emerald-700 text-white'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{errorMessage ?? statusMessage}</span>
        </div>
      )}

      {/* Abas Responsivas para Mobile (< 1024px) */}
      <div className="grid shrink-0 grid-cols-3 gap-1 border-b border-slate-200 bg-white p-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('list')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
            mobileTab === 'list'
              ? 'bg-teal-50 text-teal-900 ring-1 ring-teal-200'
              : 'text-slate-600'
          }`}
        >
          <List className="h-3.5 w-3.5" />
          <span>Catálogo ({catalogPoints.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('canvas')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
            mobileTab === 'canvas'
              ? 'bg-teal-50 text-teal-900 ring-1 ring-teal-200'
              : 'text-slate-600'
          }`}
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span>Mapa Visual</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('form')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
            mobileTab === 'form'
              ? 'bg-teal-50 text-teal-900 ring-1 ring-teal-200'
              : 'text-slate-600'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Metadados</span>
        </button>
      </div>

      {/* Layout Principal de 3 Colunas (Desktop) / Painel Ativo (Mobile) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Coluna Esquerda: Catálogo + Exportar/Importar JSON */}
        <aside
          className={`h-full w-full shrink-0 border-r border-slate-200 lg:block lg:w-80 xl:w-[330px] ${
            mobileTab === 'list' ? 'block' : 'hidden'
          }`}
        >
          <CalibrationCatalogList
            points={catalogPoints}
            schoolName={catalog?.school ?? 'Padrão Consultório'}
            selectedPointId={draftNewPoint ? null : selectedPointId}
            onSelectPoint={handleSelectCatalogPoint}
            onStartCreateNew={handleStartCreateNew}
            onExportJson={handleExport}
            onImportJson={handleImport}
            onResetDefault={handleResetDefault}
            onChangeSchoolName={updateCatalogSchool}
          />
        </aside>

        {/* Coluna Central: Palco Interativo de Calibração */}
        <main
          className={`h-full min-w-0 flex-1 ${
            mobileTab === 'canvas' ? 'block' : 'hidden lg:block'
          }`}
        >
          <CalibrationCanvas
            points={displayedPoints}
            selectedPointId={activePoint?.id ?? null}
            activeFace={activeFace}
            canUndo={undoStack.length > 0}
            onSelectPoint={handleSelectPointFromCanvas}
            onChangeFace={setActiveFace}
            onCommitCoords={(id, coords) => void handleCommitCoords(id, coords)}
            onUndo={() => void handleUndo()}
          />
        </main>

        {/* Coluna Direita: Inspetor e Editor de Metadados */}
        <aside
          className={`h-full w-full shrink-0 border-l border-slate-200 lg:block lg:w-80 xl:w-[360px] ${
            mobileTab === 'form' ? 'block' : 'hidden'
          }`}
        >
          <PointEditorForm
            point={activePoint}
            isCreatingNew={Boolean(draftNewPoint)}
            existingIds={existingIds}
            onSave={handleSavePointForm}
            onUpdateCoordsLive={(coords) => {
              if (!activePoint) return;
              void handleCommitCoords(activePoint.id, coords);
            }}
            onDelete={handleDeletePoint}
            onCancelNew={() => {
              setDraftNewPoint(null);
              setSelectedPointId(catalogPoints[0]?.id ?? null);
            }}
          />
        </aside>
      </div>
    </div>
  );
};
