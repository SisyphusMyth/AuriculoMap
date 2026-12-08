import React, { useMemo, useRef, useState } from 'react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import {
  Eye,
  EyeOff,
  FlipHorizontal2,
  Info,
  Layers,
  MapPinPlus,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import type { CatalogPoint, Coords2D } from '../../types/catalog';
import { STIMULUS_META } from '../../types/clinical';
import {
  isPointVisibleOnFace,
  normalizedToSvg,
  SVG_EAR_HEIGHT,
  SVG_EAR_WIDTH,
  svgToCanonicalNormalized,
} from '../../utils/coordinates';
import { publicAsset } from '../../utils/assets';
import { computeLeaderLabels } from '../../utils/labelLayout';
import { FreePointModal } from './FreePointModal';

const STAGE_MIN_X = -390;
const STAGE_WIDTH = 1780;
const STAGE_HEIGHT = 1400;

export const EarMap2D: React.FC = () => {
  const catalogPoints = useAppStore((s) => s.catalogPoints);

  const {
    earSide,
    activeFace,
    defaultStimulus,
    selectedPoints,
    showLeaderLines,
    showAllCatalogPoints,
    isFreePointMode,
    hoveredPointId,
    focusedPointId,
    setEarSide,
    setActiveFace,
    setShowLeaderLines,
    setShowAllCatalogPoints,
    setIsFreePointMode,
    setHoveredPointId,
    setFocusedPointId,
    toggleCatalogPoint,
    addFreePoint,
    removePoint,
    loadStressTestCluster,
  } = useWorkspaceStore();

  const svgRef = useRef<SVGSVGElement | null>(null);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const [pendingFreeCoords, setPendingFreeCoords] = useState<Coords2D | null>(null);
  const [inspectedCatalogPoint, setInspectedCatalogPoint] = useState<CatalogPoint | null>(null);

  const selectedIdsSet = useMemo(
    () => new Set(selectedPoints.map((p) => p.point_id)),
    [selectedPoints]
  );

  // Pontos ativos visíveis na face atual mantendo numeração de ordem global do protocolo
  const visibleActivePoints = useMemo(() => {
    return selectedPoints
      .map((point, idx) => ({ point, orderIndex: idx + 1 }))
      .filter(({ point }) => isPointVisibleOnFace(point.surface, activeFace));
  }, [selectedPoints, activeFace]);

  // Quantidade de pontos marcados na face oposta (alerta clínico útil)
  const oppositeFaceCount = useMemo(() => {
    const opposite = activeFace === 'anterior' ? 'posterior' : 'anterior';
    return selectedPoints.filter((p) => isPointVisibleOnFace(p.surface, opposite)).length;
  }, [selectedPoints, activeFace]);

  // Pontos base do catálogo (não selecionados) na face atual
  const visibleBaseCatalogPoints = useMemo(() => {
    if (!showAllCatalogPoints) return [];
    return catalogPoints.filter(
      (cp) => isPointVisibleOnFace(cp.surface, activeFace) && !selectedIdsSet.has(cp.id)
    );
  }, [catalogPoints, activeFace, showAllCatalogPoints, selectedIdsSet]);

  // Linhas-guia anti-colisão (Seção 7.1)
  const leaderLabels = useMemo(() => {
    if (!showLeaderLines) return [];
    return computeLeaderLabels(visibleActivePoints, earSide);
  }, [visibleActivePoints, earSide, showLeaderLines]);

  // Conversão precisa de clique na tela para o sistema SVG [0..1000, 0..1400] mesmo com zoom/pan
  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isFreePointMode || !pointerDownPos.current || !svgRef.current) return;

    const dx = Math.abs(e.clientX - pointerDownPos.current.x);
    const dy = Math.abs(e.clientY - pointerDownPos.current.y);
    pointerDownPos.current = null;

    // Se o usuário arrastou (pan), ignora o clique
    if (dx > 6 || dy > 6) return;

    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;

    const svgPoint = pt.matrixTransform(ctm.inverse());

    // Valida clique dentro da área útil da orelha [55..945] x [135..1270]
    if (
      svgPoint.x < 55 ||
      svgPoint.x > 945 ||
      svgPoint.y < 135 ||
      svgPoint.y > 1270
    ) {
      return;
    }

    const canonicalCoords = svgToCanonicalNormalized(svgPoint.x, svgPoint.y, earSide);
    setPendingFreeCoords(canonicalCoords);
  };

  const activePreviewPoint = useMemo(() => {
    const targetId = hoveredPointId || focusedPointId;
    if (!targetId) return inspectedCatalogPoint;
    return catalogPoints.find((p) => p.id === targetId) ?? inspectedCatalogPoint;
  }, [hoveredPointId, focusedPointId, catalogPoints, inspectedCatalogPoint]);

  const earSvgPath = publicAsset(
    activeFace === 'anterior'
      ? 'assets/ear_anterior.svg'
      : 'assets/ear_posterior.svg'
  );

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-slate-100/90 via-slate-50 to-slate-100 select-none">
      {/* Barra Superior de Controles do Palco */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/90 px-3 py-2 backdrop-blur-md sm:px-4">
        {/* Seletor Lateralidade: Esquerda | Direita */}
        <div className="flex items-center gap-1.5">
          <div
            className="inline-flex rounded-xl bg-slate-100 p-1 shadow-inner"
            role="group"
            aria-label="Lateralidade da orelha"
          >
            <button
              type="button"
              onClick={() => setEarSide('left')}
              className={`flex items-center rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3 ${
                earSide === 'left'
                  ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>
                Esq<span className="hidden md:inline">uerda</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setEarSide('right')}
              className={`flex items-center rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3 ${
                earSide === 'right'
                  ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>
                Dir<span className="hidden md:inline">eita</span>
              </span>
            </button>
          </div>

          {/* Seletor de Vista: Frente | Verso */}
          <div
            className="inline-flex rounded-xl bg-slate-100 p-1 shadow-inner"
            role="group"
            aria-label="Face da orelha"
          >
            <button
              type="button"
              onClick={() => setActiveFace('anterior')}
              className={`relative flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3 ${
                activeFace === 'anterior'
                  ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Frente</span>
              {activeFace === 'posterior' && oppositeFaceCount > 0 && (
                <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-bold text-white">
                  {oppositeFaceCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveFace('posterior')}
              className={`relative flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3 ${
                activeFace === 'posterior'
                  ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Verso</span>
              {activeFace === 'anterior' && oppositeFaceCount > 0 && (
                <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-bold text-white">
                  {oppositeFaceCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Botão + Ponto Livre & Indicador Dual-Ready 2D/3D */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsFreePointMode(!isFreePointMode)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
              isFreePointMode
                ? 'bg-amber-500 text-white shadow-md ring-2 ring-amber-300'
                : 'border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
            }`}
          >
            <MapPinPlus className="h-3.5 w-3.5" />
            <span>{isFreePointMode ? 'Cancelar Ponto Livre' : '+ Ponto Livre'}</span>
          </button>

          <div
            className="hidden items-center rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-[11px] font-medium sm:inline-flex"
            title="Arquitetura Dual-Ready: Motor 2D ativo (3D previsto para V2)"
          >
            <span className="rounded-lg bg-white px-2 py-1 font-semibold text-slate-800 shadow-sm">
              2D
            </span>
            <span className="px-2 py-1 text-slate-400">3D (V2)</span>
          </div>
        </div>
      </div>

      {/* Banner de Instrução quando Modo Ponto Livre está ativo */}
      {isFreePointMode && (
        <div className="z-20 flex items-center justify-between bg-amber-500 px-4 py-1.5 text-xs font-medium text-white shadow-sm">
          <span>
            Toque ou clique diretamente sobre qualquer região da orelha para inserir um ponto customizado.
          </span>
          <button
            type="button"
            onClick={() => setIsFreePointMode(false)}
            className="rounded bg-white/20 px-2 py-0.5 text-[11px] font-semibold hover:bg-white/30"
          >
            Esc
          </button>
        </div>
      )}

      {/* Área Interativa com Pan / Zoom / Pinch */}
      <div className="relative flex-1 overflow-hidden">
        <TransformWrapper
          initialScale={1}
          minScale={0.65}
          maxScale={4.5}
          centerOnInit
          wheel={{ step: 0.12 }}
          panning={{ velocityDisabled: true }}
          doubleClick={{ disabled: isFreePointMode, mode: 'zoomIn', step: 0.6 }}
        >
          {({ zoomIn, zoomOut, resetTransform }) => (
            <>
              <TransformComponent
                wrapperStyle={{ width: '100%', height: '100%' }}
                contentStyle={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg
                  ref={svgRef}
                  viewBox={`${STAGE_MIN_X} 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
                  className={`h-full max-h-[calc(100vh-140px)] w-full max-w-full drop-shadow-sm ${
                    isFreePointMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
                  }`}
                  onPointerDown={handleSvgPointerDown}
                  onPointerUp={handleSvgPointerUp}
                >
                  {/* Cabeçalho discreto de orientação anatômica dentro do palco */}
                  <text
                    x={SVG_EAR_WIDTH / 2}
                    y={48}
                    textAnchor="middle"
                    className="fill-slate-400 text-[22px] font-semibold uppercase tracking-[0.18em]"
                  >
                    {activeFace === 'anterior' ? 'Vista Anterior' : 'Vista Posterior'} • Orelha{' '}
                    {earSide === 'right' ? 'Direita' : 'Esquerda'}
                  </text>

                  {/* Ilustração Vetorial da Orelha com Espelhamento Matemático L/R */}
                  <g
                    transform={
                      earSide === 'left'
                        ? `translate(${SVG_EAR_WIDTH}, 0) scale(-1, 1)`
                        : undefined
                    }
                  >
                    <image
                      href={earSvgPath}
                      x={0}
                      y={0}
                      width={SVG_EAR_WIDTH}
                      height={SVG_EAR_HEIGHT}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  </g>

                  {/* Camada 1: Pontos Base do Catálogo (não selecionados) */}
                  {visibleBaseCatalogPoints.map((cp) => {
                    const { svgX, svgY } = normalizedToSvg(cp.coords_2d, earSide);
                    const isHovered = hoveredPointId === cp.id;
                    const isInternal = cp.surface === 'internal';

                    return (
                      <g
                        key={cp.id}
                        className="cursor-pointer"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isFreePointMode) return;
                          toggleCatalogPoint(cp);
                          setInspectedCatalogPoint(cp);
                        }}
                        onMouseEnter={() => setHoveredPointId(cp.id)}
                        onMouseLeave={() => setHoveredPointId(null)}
                      >
                        {/* Área de toque expandida para precisão no celular */}
                        <circle cx={svgX} cy={svgY} r={22} fill="transparent" />

                        {isHovered && (
                          <circle
                            cx={svgX}
                            cy={svgY}
                            r={16}
                            fill="#0d9488"
                            fillOpacity={0.18}
                          />
                        )}

                        {isInternal ? (
                          <circle
                            cx={svgX}
                            cy={svgY}
                            r={isHovered ? 10 : 7.5}
                            fill="#ffffff"
                            fillOpacity={0.85}
                            stroke={isHovered ? '#0f766e' : '#64748b'}
                            strokeWidth={2.4}
                            strokeDasharray="3.5 2.5"
                          />
                        ) : (
                          <circle
                            cx={svgX}
                            cy={svgY}
                            r={isHovered ? 9.5 : 6.5}
                            fill={isHovered ? '#0d9488' : '#475569'}
                            fillOpacity={isHovered ? 0.95 : 0.55}
                            stroke="#ffffff"
                            strokeWidth={2}
                          />
                        )}
                      </g>
                    );
                  })}

                  {/* Camada 2: Linhas-Guia Anti-Colisão (Leader Lines) */}
                  {showLeaderLines &&
                    leaderLabels.map((item) => {
                      const stim = STIMULUS_META[item.point.stimulus_type];
                      const isHighlighted =
                        hoveredPointId === item.point.point_id ||
                        focusedPointId === item.point.point_id;
                      const isLeft = item.side === 'left';
                      const textX = isLeft ? item.anchorSvgX - 12 : item.anchorSvgX + 12;

                      // Estimativa limpa de largura do pill de fundo para leitura impecável
                      const fullLabel = `${item.indexNumber}. ${item.displayText}`;
                      const pillWidth = Math.min(378, Math.max(150, fullLabel.length * 13.2 + 28));
                      const pillX = isLeft ? item.anchorSvgX - pillWidth - 4 : item.anchorSvgX + 4;

                      return (
                        <g
                          key={`leader_${item.point.point_id}`}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredPointId(item.point.point_id)}
                          onMouseLeave={() => setHoveredPointId(null)}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            setFocusedPointId(item.point.point_id);
                          }}
                        >
                          {/* Halo branco sob a polyline para contraste sobre contornos da orelha */}
                          <polyline
                            points={`${item.pinSvgX},${item.pinSvgY} ${item.elbowSvgX},${item.labelSvgY} ${item.anchorSvgX},${item.labelSvgY}`}
                            fill="none"
                            stroke="#ffffff"
                            strokeWidth={5}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            opacity={0.85}
                          />
                          <polyline
                            points={`${item.pinSvgX},${item.pinSvgY} ${item.elbowSvgX},${item.labelSvgY} ${item.anchorSvgX},${item.labelSvgY}`}
                            fill="none"
                            stroke={isHighlighted ? '#0f766e' : '#334155'}
                            strokeWidth={isHighlighted ? 3.2 : 2.1}
                            strokeDasharray={
                              item.point.surface === 'internal' ? '6 4' : undefined
                            }
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <circle
                            cx={item.anchorSvgX}
                            cy={item.labelSvgY}
                            r={4}
                            fill={isHighlighted ? '#0f766e' : '#334155'}
                          />

                          {/* Caixa de Rótulo Lateral Alinhada */}
                          <rect
                            x={pillX}
                            y={item.labelSvgY - 20}
                            width={pillWidth}
                            height={40}
                            rx={10}
                            fill={isHighlighted ? '#f0fdfa' : '#ffffff'}
                            fillOpacity={0.96}
                            stroke={isHighlighted ? '#0d9488' : '#cbd5e1'}
                            strokeWidth={isHighlighted ? 2.4 : 1.5}
                          />
                          <text
                            x={textX}
                            y={item.labelSvgY + 7}
                            textAnchor={isLeft ? 'end' : 'start'}
                            className="fill-slate-900 text-[21px] font-semibold"
                          >
                            <tspan fill={stim.fillHex} className="font-bold">
                              {stim.symbol}{' '}
                            </tspan>
                            <tspan className="fill-slate-500 font-bold">
                              {item.indexNumber}.{' '}
                            </tspan>
                            {item.displayText}
                          </text>
                        </g>
                      );
                    })}

                  {/* Camada 3: Pinos dos Pontos Selecionados no Protocolo */}
                  {visibleActivePoints.map(({ point, orderIndex }) => {
                    const { svgX, svgY } = normalizedToSvg(point.coords_2d, earSide);
                    const stim = STIMULUS_META[point.stimulus_type];
                    const isInternal = point.surface === 'internal';
                    const isHighlighted =
                      hoveredPointId === point.point_id || focusedPointId === point.point_id;

                    return (
                      <g
                        key={`active_${point.point_id}`}
                        className="cursor-pointer"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isFreePointMode) return;
                          const catalogMatch = catalogPoints.find(
                            (c) => c.id === point.point_id
                          );
                          if (catalogMatch) {
                            setInspectedCatalogPoint(catalogMatch);
                          }
                          removePoint(point.point_id);
                        }}
                        onMouseEnter={() => setHoveredPointId(point.point_id)}
                        onMouseLeave={() => setHoveredPointId(null)}
                      >
                        <circle cx={svgX} cy={svgY} r={24} fill="transparent" />

                        {isHighlighted && (
                          <circle
                            cx={svgX}
                            cy={svgY}
                            r={24}
                            fill={stim.fillHex}
                            fillOpacity={0.22}
                          />
                        )}

                        {/* Distinção visual obrigatória para Ponto Interno (ADR-04): anel tracejado/vazado */}
                        {isInternal ? (
                          <>
                            <circle
                              cx={svgX}
                              cy={svgY}
                              r={18.5}
                              fill="#ffffff"
                              fillOpacity={0.92}
                              stroke={stim.strokeHex}
                              strokeWidth={3.2}
                              strokeDasharray="5.5 4"
                            />
                            <circle
                              cx={svgX}
                              cy={svgY}
                              r={9.5}
                              fill="none"
                              stroke={stim.fillHex}
                              strokeWidth={4}
                            />
                          </>
                        ) : (
                          <>
                            <circle
                              cx={svgX}
                              cy={svgY}
                              r={14}
                              fill={stim.fillHex}
                              stroke="#ffffff"
                              strokeWidth={3.5}
                            />
                            <circle
                              cx={svgX}
                              cy={svgY}
                              r={15.5}
                              fill="none"
                              stroke={stim.strokeHex}
                              strokeWidth={1.6}
                            />
                          </>
                        )}

                        {/* Quando linhas-guia estão ocultas, exibe o número diretamente ao lado do pino */}
                        {!showLeaderLines && (
                          <text
                            x={svgX}
                            y={svgY + 5}
                            textAnchor="middle"
                            className={`text-[14px] font-bold ${
                              isInternal ? 'fill-slate-900' : 'fill-white'
                            }`}
                          >
                            {orderIndex}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </TransformComponent>

              {/* Card Flutuante de Pré-Visualização Clínica Rápida */}
              {activePreviewPoint && (
                <div className="pointer-events-auto absolute left-3 top-3 z-20 max-w-[285px] rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-lg backdrop-blur-md sm:max-w-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                          {activePreviewPoint.code}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {activePreviewPoint.anatomical_zone_label}
                        </span>
                        {activePreviewPoint.surface === 'internal' && (
                          <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                            Interno
                          </span>
                        )}
                      </div>
                      <h4 className="mt-0.5 text-sm font-bold text-slate-900">
                        {activePreviewPoint.name}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInspectedCatalogPoint(null);
                        setFocusedPointId(null);
                      }}
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      aria-label="Fechar detalhes do ponto"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                    {activePreviewPoint.clinical_notes}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {activePreviewPoint.indications.slice(0, 4).map((ind) => (
                      <span
                        key={ind}
                        className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                      >
                        {ind}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Controles Inferiores Esquerda: Toggles de Linhas-Guia, Pontos Base e Teste de Estresse */}
              <div className="pointer-events-auto absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowLeaderLines(!showLeaderLines)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium shadow-sm backdrop-blur-md transition ${
                    showLeaderLines
                      ? 'border-teal-300 bg-teal-50/95 text-teal-900'
                      : 'border-slate-200 bg-white/90 text-slate-600 hover:bg-white'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Linhas-guia</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAllCatalogPoints(!showAllCatalogPoints)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium shadow-sm backdrop-blur-md transition ${
                    showAllCatalogPoints
                      ? 'border-slate-300 bg-white/95 text-slate-800'
                      : 'border-slate-200 bg-white/80 text-slate-500 hover:bg-white'
                  }`}
                >
                  {showAllCatalogPoints ? (
                    <Eye className="h-3.5 w-3.5 text-teal-700" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">Pontos base</span>
                </button>

                {selectedPoints.length === 0 && catalogPoints.length > 0 && (
                  <button
                    type="button"
                    onClick={() => loadStressTestCluster(catalogPoints)}
                    title="Carregar protocolo de demonstração com 6 pontos agrupados no polo superior (Seção 9.3)"
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50/95 px-2.5 py-1.5 text-xs font-medium text-amber-900 shadow-sm hover:bg-amber-100"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    <span className="hidden sm:inline">Demo 6 Pontos</span>
                  </button>
                )}
              </div>

              {/* Controles Flutuantes de Zoom & Espelhamento Rápido (Inferior Direita) */}
              <div className="pointer-events-auto absolute bottom-3 right-3 z-20 flex flex-col gap-1.5 rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-md backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => zoomIn(0.35)}
                  className=" flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
                  title="Aumentar zoom"
                  aria-label="Aumentar zoom"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => zoomOut(0.35)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
                  title="Reduzir zoom"
                  aria-label="Reduzir zoom"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => resetTransform()}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
                  title="Centralizar em 100%"
                  aria-label="Restaurar zoom"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <div className="my-0.5 h-px bg-slate-200" />
                <button
                  type="button"
                  onClick={() => setEarSide(earSide === 'right' ? 'left' : 'right')}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-teal-700 hover:bg-teal-50"
                  title="Inverter Orelha (Direita ↔ Esquerda)"
                  aria-label="Inverter Orelha"
                >
                  <FlipHorizontal2 className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </TransformWrapper>

        {/* Legenda compacta no canto superior direito desktop (zero colisão com botões inferiores) */}
        <div className="pointer-events-none absolute right-3 top-3 hidden items-center gap-3 rounded-full border border-slate-200/80 bg-white/90 px-3.5 py-1.5 text-[11px] text-slate-600 shadow-sm backdrop-blur-sm xl:flex">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-600" /> Superficial
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded-full border-2 border-dashed border-amber-700 bg-white" />{' '}
            Interno / Oculto
          </span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <Info className="h-3 w-3" /> Clique para marcar
          </span>
        </div>
      </div>

      {/* Modal de confirmação de Ponto Livre */}
      {pendingFreeCoords && (
        <FreePointModal
          coords={pendingFreeCoords}
          activeFace={activeFace}
          defaultStimulus={defaultStimulus}
          onCancel={() => setPendingFreeCoords(null)}
          onConfirm={(data) => {
            addFreePoint({
              label: data.label,
              coords_2d: pendingFreeCoords,
              surface: data.surface,
              stimulus_type: data.stimulus_type,
              note: data.note,
            });
            setPendingFreeCoords(null);
          }}
        />
      )}
    </div>
  );
};
