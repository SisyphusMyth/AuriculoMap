import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';
import {
  Crosshair,
  Grid3X3,
  Move,
  RotateCcw,
  Tag,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CatalogPoint, Coords2D, EarFace } from '../../types/catalog';
import {
  isPointVisibleOnFace,
  SVG_EAR_HEIGHT,
  SVG_EAR_WIDTH,
} from '../../utils/coordinates';
import { publicAsset } from '../../utils/assets';

interface CalibrationCanvasProps {
  points: CatalogPoint[];
  selectedPointId: string | null;
  activeFace: EarFace;
  canUndo: boolean;
  onSelectPoint: (pointId: string) => void;
  onChangeFace: (face: EarFace) => void;
  onCommitCoords: (pointId: string, coords: Coords2D) => void;
  onUndo: () => void;
}

function round3(v: number): number {
  return Number(Math.max(0, Math.min(1, v)).toFixed(3));
}

export const CalibrationCanvas: React.FC<CalibrationCanvasProps> = ({
  points,
  selectedPointId,
  activeFace,
  canUndo,
  onSelectPoint,
  onChangeFace,
  onCommitCoords,
  onUndo,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [liveCoords, setLiveCoords] = useState<Coords2D | null>(null);
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showLabelsOnMap, setShowLabelsOnMap] = useState(false);
  const [clickToPlaceMode, setClickToPlaceMode] = useState(false);

  const selectedPoint = useMemo(
    () => points.find((p) => p.id === selectedPointId) ?? null,
    [points, selectedPointId]
  );

  const visiblePoints = useMemo(
    () => points.filter((p) => isPointVisibleOnFace(p.surface, activeFace)),
    [points, activeFace]
  );

  const oppositeFaceCount = useMemo(() => {
    const other: EarFace = activeFace === 'anterior' ? 'posterior' : 'anterior';
    return points.filter((p) => isPointVisibleOnFace(p.surface, other)).length;
  }, [points, activeFace]);

  // Converte coordenadas de tela (clientX/clientY) para coordenadas normalizadas [0..1] com 3 casas decimais
  const clientToNormalized = useCallback(
    (clientX: number, clientY: number): Coords2D | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const ctm = svg.getScreenCTM();
      if (!ctm) return null;

      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const svgPt = pt.matrixTransform(ctm.inverse());

      return {
        x: round3(svgPt.x / SVG_EAR_WIDTH),
        y: round3(svgPt.y / SVG_EAR_HEIGHT),
      };
    },
    []
  );

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId) return;
    e.preventDefault();
    const coords = clientToNormalized(e.clientX, e.clientY);
    if (coords) {
      setLiveCoords(coords);
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingId) {
      const finalCoords = clientToNormalized(e.clientX, e.clientY) ?? liveCoords;
      const targetId = draggingId;
      setDraggingId(null);
      setLiveCoords(null);

      if (finalCoords) {
        onCommitCoords(targetId, finalCoords);
      }
      return;
    }

    if (clickToPlaceMode && selectedPoint) {
      const coords = clientToNormalized(e.clientX, e.clientY);
      if (coords) {
        onCommitCoords(selectedPoint.id, coords);
      }
    }
  };

  // Ajuste fino milimétrico pelas setas do teclado (±0.001 ou Shift ±0.010)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedPoint) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (canUndo) {
          e.preventDefault();
          onUndo();
        }
        return;
      }

      const step = e.shiftKey ? 0.01 : 0.001;
      let dx = 0;
      let dy = 0;

      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;

      e.preventDefault();
      onCommitCoords(selectedPoint.id, {
        x: round3(selectedPoint.coords_2d.x + dx),
        y: round3(selectedPoint.coords_2d.y + dy),
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPoint, canUndo, onCommitCoords, onUndo]);

  const activeHudCoords: Coords2D | null =
    draggingId && liveCoords
      ? liveCoords
      : selectedPoint
      ? selectedPoint.coords_2d
      : null;

  const earSvgPath = publicAsset(
    activeFace === 'anterior'
      ? 'assets/ear_anterior.svg'
      : 'assets/ear_posterior.svg'
  );

  const gridTicks = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-slate-100 select-none">
      {/* Barra Superior do Palco de Calibração */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur-md">
        <div className="flex items-center gap-2">
          {/* Seletor de Face (sempre na Orelha Direita de referência canônica) */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => onChangeFace('anterior')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeFace === 'anterior'
                  ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Frente ({points.length - oppositeFaceCount})
            </button>
            <button
              type="button"
              onClick={() => onChangeFace('posterior')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeFace === 'posterior'
                  ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Verso ({activeFace === 'posterior' ? visiblePoints.length : oppositeFaceCount})
            </button>
          </div>

          <span className="hidden rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 xl:inline-block">
            Referência Padrão: Orelha Direita
          </span>
        </div>

        {/* HUD de Coordenadas em Tempo Real + Ações Rápidas */}
        <div className="flex items-center gap-1.5">
          {activeHudCoords && (
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-2.5 py-1.5 font-mono text-xs font-semibold text-teal-300 shadow-sm">
              <span>x:{activeHudCoords.x.toFixed(3)}</span>
              <span className="text-slate-500">|</span>
              <span>y:{activeHudCoords.y.toFixed(3)}</span>
            </div>
          )}

          <button
            type="button"
            disabled={!selectedPoint}
            onClick={() => setClickToPlaceMode(!clickToPlaceMode)}
            title="Quando ativo, basta clicar/tocar em qualquer local da orelha para mover o ponto selecionado"
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
              clickToPlaceMode
                ? 'bg-amber-500 text-white shadow-sm ring-2 ring-amber-300'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {clickToPlaceMode ? 'Clique Move: ON' : 'Mover por Clique'}
            </span>
          </button>

          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Desfazer último movimento (Ctrl+Z)"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Desfazer</span>
          </button>
        </div>
      </div>

      {/* Banner de orientação rápida */}
      <div className="z-10 flex items-center justify-between border-b border-slate-200/70 bg-teal-50/70 px-3 py-1 text-[11px] font-medium text-teal-900">
        <span className="flex items-center gap-1.5 truncate">
          <Move className="h-3.5 w-3.5 shrink-0 text-teal-700" />
          {selectedPoint ? (
            <>
              Calibrando: <strong>{selectedPoint.name}</strong> ({selectedPoint.code}) — arraste o
              pino sobre a orelha ou use as setas do teclado (±0.001).
            </>
          ) : (
            'Selecione um ponto na lista ou clique diretamente em um pino na orelha para arrastá-lo.'
          )}
        </span>
      </div>

      {/* Palco SVG com Zoom/Pan (pausado automaticamente durante o arraste de pino) */}
      <div className="relative flex-1 overflow-hidden">
        <TransformWrapper
          initialScale={1}
          minScale={0.7}
          maxScale={5}
          centerOnInit
          panning={{ disabled: Boolean(draggingId) || clickToPlaceMode, velocityDisabled: true }}
          wheel={{ step: 0.14 }}
          doubleClick={{ disabled: true }}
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
                  viewBox="-90 0 1180 1400"
                  onPointerMove={handleSvgPointerMove}
                  onPointerUp={handleSvgPointerUp}
                  onPointerCancel={() => {
                    setDraggingId(null);
                    setLiveCoords(null);
                  }}
                  className={`h-full max-h-[calc(100vh-155px)] w-full max-w-full ${
                    draggingId
                      ? 'cursor-grabbing'
                      : clickToPlaceMode
                      ? 'cursor-crosshair'
                      : 'cursor-grab'
                  }`}
                >
                  {/* Moldura sutil da caixa canônica [0..1000 x 0..1400] */}
                  <rect
                    x={0}
                    y={0}
                    width={SVG_EAR_WIDTH}
                    height={SVG_EAR_HEIGHT}
                    fill="#ffffff"
                    fillOpacity={0.55}
                    stroke="#cbd5e1"
                    strokeWidth={2}
                    rx={16}
                  />

                  {/* Ilustração Vetorial da Orelha Direita */}
                  <image
                    href={earSvgPath}
                    x={0}
                    y={0}
                    width={SVG_EAR_WIDTH}
                    height={SVG_EAR_HEIGHT}
                    preserveAspectRatio="xMidYMid meet"
                  />

                  {/* Grade Normalizada de Precisão [0.0 .. 1.0] */}
                  {showGrid && (
                    <g className="pointer-events-none">
                      {gridTicks.map((t) => {
                        const gx = t * SVG_EAR_WIDTH;
                        const gy = t * SVG_EAR_HEIGHT;
                        return (
                          <React.Fragment key={t}>
                            <line
                              x1={gx}
                              y1={0}
                              x2={gx}
                              y2={SVG_EAR_HEIGHT}
                              stroke="#0f766e"
                              strokeOpacity={t === 0.5 ? 0.35 : 0.16}
                              strokeWidth={t === 0.5 ? 2 : 1.2}
                              strokeDasharray={t === 0.5 ? undefined : '6 6'}
                            />
                            <text
                              x={gx}
                              y={26}
                              textAnchor="middle"
                              className="fill-teal-800/70 font-mono text-[17px] font-semibold"
                            >
                              {t.toFixed(1)}
                            </text>

                            <line
                              x1={0}
                              y1={gy}
                              x2={SVG_EAR_WIDTH}
                              y2={gy}
                              stroke="#0f766e"
                              strokeOpacity={t === 0.5 ? 0.35 : 0.16}
                              strokeWidth={t === 0.5 ? 2 : 1.2}
                              strokeDasharray={t === 0.5 ? undefined : '6 6'}
                            />
                            <text
                              x={14}
                              y={gy - 6}
                              className="fill-teal-800/70 font-mono text-[17px] font-semibold"
                            >
                              {t.toFixed(1)}
                            </text>
                          </React.Fragment>
                        );
                      })}
                    </g>
                  )}

                  {/* Mira Cruzada (Crosshair) no Ponto Selecionado / Sendo Arrastado */}
                  {selectedPoint &&
                    isPointVisibleOnFace(selectedPoint.surface, activeFace) &&
                    (() => {
                      const c =
                        draggingId === selectedPoint.id && liveCoords
                          ? liveCoords
                          : selectedPoint.coords_2d;
                      const cx = c.x * SVG_EAR_WIDTH;
                      const cy = c.y * SVG_EAR_HEIGHT;
                      return (
                        <g className="pointer-events-none">
                          <line
                            x1={cx}
                            y1={0}
                            x2={cx}
                            y2={SVG_EAR_HEIGHT}
                            stroke="#0d9488"
                            strokeWidth={1.8}
                            strokeDasharray="5 4"
                            opacity={0.75}
                          />
                          <line
                            x1={0}
                            y1={cy}
                            x2={SVG_EAR_WIDTH}
                            y2={cy}
                            stroke="#0d9488"
                            strokeWidth={1.8}
                            strokeDasharray="5 4"
                            opacity={0.75}
                          />
                        </g>
                      );
                    })()}

                  {/* Pinos Arrastáveis do Catálogo */}
                  {visiblePoints.map((pt) => {
                    const isSelected = pt.id === selectedPointId;
                    const isBeingDragged = pt.id === draggingId;
                    const coords =
                      isBeingDragged && liveCoords ? liveCoords : pt.coords_2d;
                    const svgX = coords.x * SVG_EAR_WIDTH;
                    const svgY = coords.y * SVG_EAR_HEIGHT;
                    const isInternal = pt.surface === 'internal';

                    return (
                      <g
                        key={pt.id}
                        className={isBeingDragged ? 'cursor-grabbing' : 'cursor-grab'}
                        onMouseEnter={() => setHoveredPinId(pt.id)}
                        onMouseLeave={() => setHoveredPinId(null)}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.currentTarget.setPointerCapture?.(e.pointerId);
                          onSelectPoint(pt.id);
                          setDraggingId(pt.id);
                          setLiveCoords(pt.coords_2d);
                        }}
                        onPointerUp={(e) => {
                          if (draggingId === pt.id) {
                            e.stopPropagation();
                            e.currentTarget.releasePointerCapture?.(e.pointerId);
                            const finalCoords =
                              clientToNormalized(e.clientX, e.clientY) ?? liveCoords;
                            setDraggingId(null);
                            setLiveCoords(null);
                            if (finalCoords) {
                              onCommitCoords(pt.id, finalCoords);
                            }
                          }
                        }}
                      >
                        {/* Área de toque generosa */}
                        <circle cx={svgX} cy={svgY} r={24} fill="transparent" />

                        {isSelected && (
                          <circle
                            cx={svgX}
                            cy={svgY}
                            r={23}
                            fill="#0d9488"
                            fillOpacity={0.24}
                            stroke="#0f766e"
                            strokeWidth={2}
                          />
                        )}

                        {isInternal ? (
                          <>
                            <circle
                              cx={svgX}
                              cy={svgY}
                              r={isSelected ? 15 : 11}
                              fill="#ffffff"
                              stroke={isSelected ? '#d97706' : '#475569'}
                              strokeWidth={3}
                              strokeDasharray="4.5 3.5"
                            />
                            <circle
                              cx={svgX}
                              cy={svgY}
                              r={isSelected ? 6 : 4.5}
                              fill={isSelected ? '#d97706' : '#475569'}
                            />
                          </>
                        ) : (
                          <circle
                            cx={svgX}
                            cy={svgY}
                            r={isSelected ? 13 : 9}
                            fill={isSelected ? '#0f766e' : '#334155'}
                            fillOpacity={isSelected ? 1 : 0.8}
                            stroke="#ffffff"
                            strokeWidth={3}
                          />
                        )}

                        {/* Rótulo compacto flutuante ao lado do pino */}
                        {(showLabelsOnMap || isSelected || hoveredPinId === pt.id) && (
                          <g className="pointer-events-none">
                            <rect
                              x={svgX + 16}
                              y={svgY - 14}
                              width={Math.max(76, pt.name.length * 10.5 + 22)}
                              height={28}
                              rx={7}
                              fill={isSelected ? '#0f172a' : '#ffffff'}
                              fillOpacity={isSelected ? 0.92 : 0.88}
                              stroke={isSelected ? '#14b8a6' : '#cbd5e1'}
                              strokeWidth={1.5}
                            />
                            <text
                              x={svgX + 24}
                              y={svgY + 5}
                              className={`text-[15px] font-semibold ${
                                isSelected ? 'fill-white' : 'fill-slate-800'
                              }`}
                            >
                              {pt.name}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </TransformComponent>

              {/* Toggles Visuais Inferiores Esquerda */}
              <div className="pointer-events-auto absolute bottom-3 left-3 z-20 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGrid(!showGrid)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium shadow-sm backdrop-blur-md transition ${
                    showGrid
                      ? 'border-teal-300 bg-teal-50/95 text-teal-900'
                      : 'border-slate-200 bg-white/90 text-slate-600'
                  }`}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  <span>Grade [0..1]</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLabelsOnMap(!showLabelsOnMap)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium shadow-sm backdrop-blur-md transition ${
                    showLabelsOnMap
                      ? 'border-slate-300 bg-white/95 text-slate-800'
                      : 'border-slate-200 bg-white/80 text-slate-500'
                  }`}
                >
                  <Tag className="h-3.5 w-3.5 text-teal-700" />
                  <span>Nomes no mapa</span>
                </button>
              </div>

              {/* Controles de Zoom Inferiores Direita */}
              <div className="pointer-events-auto absolute bottom-3 right-3 z-20 flex flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-md backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => zoomIn(0.4)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
                  title="Aumentar zoom"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => zoomOut(0.4)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
                  title="Reduzir zoom"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => resetTransform()}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
                  title="Restaurar zoom 100%"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </TransformWrapper>
      </div>
    </div>
  );
};
