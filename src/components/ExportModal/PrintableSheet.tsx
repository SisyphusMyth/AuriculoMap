import React, { forwardRef, useEffect, useMemo, useState } from 'react';
import { Ear } from 'lucide-react';
import type { EarFace, EarSide } from '../../types/catalog';
import {
  STIMULUS_META,
  type SessionPoint,
  type StimulusType,
  type TherapistProfile,
} from '../../types/clinical';
import { loadSvgAsDataUrl, publicAsset } from '../../utils/assets';
import {
  isPointVisibleOnFace,
  normalizedToSvg,
  SVG_EAR_HEIGHT,
  SVG_EAR_WIDTH,
} from '../../utils/coordinates';
import { computeLeaderLabels } from '../../utils/labelLayout';

export type ExportFaceSelection = 'anterior' | 'posterior' | 'both';

export interface PrintableSheetProps {
  therapistProfile: TherapistProfile;
  patientDisplayName: string;
  sessionTitle: string;
  sessionDate: string;
  earSide: EarSide;
  faceSelection: ExportFaceSelection;
  points: SessionPoint[];
  chiefComplaint: string;
  clinicalNotes: string;
  patientInstructions: string;
  economicMode: boolean;
  includeClinicalNotes: boolean;
  forPrintPortal?: boolean;
}

function formatBrDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

interface SingleEarDiagramProps {
  face: EarFace;
  earSide: EarSide;
  allPoints: SessionPoint[];
  earDataUrl: string;
  economicMode: boolean;
  compact?: boolean;
}

const SingleEarDiagram: React.FC<SingleEarDiagramProps> = ({
  face,
  earSide,
  allPoints,
  earDataUrl,
  economicMode,
  compact = false,
}) => {
  const visibleActivePoints = useMemo(
    () =>
      allPoints
        .map((point, idx) => ({ point, orderIndex: idx + 1 }))
        .filter(({ point }) => isPointVisibleOnFace(point.surface, face)),
    [allPoints, face]
  );

  const leaderLabels = useMemo(
    () => computeLeaderLabels(visibleActivePoints, earSide),
    [visibleActivePoints, earSide]
  );

  return (
    <div className="flex flex-col items-center">
      <div className="mb-1 rounded-full border border-slate-300 bg-slate-100 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-700">
        {face === 'anterior' ? 'Vista Anterior' : 'Vista Posterior'} • Orelha{' '}
        {earSide === 'right' ? 'Direita' : 'Esquerda'}
      </div>

      <svg
        viewBox="-390 100 1780 1210"
        className={compact ? 'h-[370px] w-full' : 'h-[590px] w-full'}
      >
        {/* Ilustração Base da Orelha (aplica escala de cinza somente aqui no Modo Econômico - Seção 7.3) */}
        <g
          transform={
            earSide === 'left'
              ? `translate(${SVG_EAR_WIDTH}, 0) scale(-1, 1)`
              : undefined
          }
          style={
            economicMode
              ? { filter: 'grayscale(100%) contrast(118%) brightness(105%)' }
              : undefined
          }
        >
          <image
            href={earDataUrl}
            x={0}
            y={0}
            width={SVG_EAR_WIDTH}
            height={SVG_EAR_HEIGHT}
            preserveAspectRatio="xMidYMid meet"
          />
        </g>

        {/* Linhas-Guia Anti-Colisão Nítidas */}
        {leaderLabels.map((item) => {
          const stim = STIMULUS_META[item.point.stimulus_type];
          const isLeft = item.side === 'left';
          const textX = isLeft ? item.anchorSvgX - 12 : item.anchorSvgX + 12;
          const fullLabel = `${item.indexNumber}. ${item.displayText}`;
          const pillWidth = Math.min(380, Math.max(155, fullLabel.length * 13.4 + 30));
          const pillX = isLeft ? item.anchorSvgX - pillWidth - 4 : item.anchorSvgX + 4;

          const accentStroke = economicMode ? '#0f172a' : '#334155';
          const symbolColor = economicMode ? '#0f172a' : stim.fillHex;

          return (
            <g key={`print_leader_${item.point.point_id}`}>
              <polyline
                points={`${item.pinSvgX},${item.pinSvgY} ${item.elbowSvgX},${item.labelSvgY} ${item.anchorSvgX},${item.labelSvgY}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth={5.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={`${item.pinSvgX},${item.pinSvgY} ${item.elbowSvgX},${item.labelSvgY} ${item.anchorSvgX},${item.labelSvgY}`}
                fill="none"
                stroke={accentStroke}
                strokeWidth={2.5}
                strokeDasharray={item.point.surface === 'internal' ? '7 4' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={item.anchorSvgX}
                cy={item.labelSvgY}
                r={4.5}
                fill={accentStroke}
              />

              <rect
                x={pillX}
                y={item.labelSvgY - 21}
                width={pillWidth}
                height={42}
                rx={9}
                fill="#ffffff"
                stroke={economicMode ? '#475569' : '#cbd5e1'}
                strokeWidth={1.8}
              />
              <text
                x={textX}
                y={item.labelSvgY + 7}
                textAnchor={isLeft ? 'end' : 'start'}
                fill="#0f172a"
                fontSize="21"
                fontWeight="700"
                fontFamily="Inter, system-ui, sans-serif"
              >
                <tspan fill={symbolColor}>{stim.symbol} </tspan>
                <tspan fill="#475569">{item.indexNumber}. </tspan>
                {item.displayText}
              </text>
            </g>
          );
        })}

        {/* Pinos Marcados */}
        {visibleActivePoints.map(({ point }) => {
          const { svgX, svgY } = normalizedToSvg(point.coords_2d, earSide);
          const stim = STIMULUS_META[point.stimulus_type];
          const isInternal = point.surface === 'internal';
          const pinFill = economicMode ? '#0f172a' : stim.fillHex;
          const pinStroke = economicMode ? '#0f172a' : stim.strokeHex;

          return (
            <g key={`print_pin_${point.point_id}`}>
              {isInternal ? (
                <>
                  <circle
                    cx={svgX}
                    cy={svgY}
                    r={19}
                    fill="#ffffff"
                    stroke={pinStroke}
                    strokeWidth={3.5}
                    strokeDasharray="5.5 4"
                  />
                  <circle
                    cx={svgX}
                    cy={svgY}
                    r={9.5}
                    fill="none"
                    stroke={pinFill}
                    strokeWidth={4.2}
                  />
                </>
              ) : (
                <>
                  <circle
                    cx={svgX}
                    cy={svgY}
                    r={14.5}
                    fill={pinFill}
                    stroke="#ffffff"
                    strokeWidth={3.8}
                  />
                  <circle
                    cx={svgX}
                    cy={svgY}
                    r={16}
                    fill="none"
                    stroke={pinStroke}
                    strokeWidth={1.8}
                  />
                </>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const PrintableSheet = forwardRef<HTMLDivElement, PrintableSheetProps>(
  (
    {
      therapistProfile,
      patientDisplayName,
      sessionTitle,
      sessionDate,
      earSide,
      faceSelection,
      points,
      chiefComplaint,
      clinicalNotes,
      patientInstructions,
      economicMode,
      includeClinicalNotes,
      forPrintPortal = false,
    },
    ref
  ) => {
    const [anteriorDataUrl, setAnteriorDataUrl] = useState<string>(() =>
      publicAsset('assets/ear_anterior.svg')
    );
    const [posteriorDataUrl, setPosteriorDataUrl] = useState<string>(() =>
      publicAsset('assets/ear_posterior.svg')
    );

    useEffect(() => {
      let active = true;
      void loadSvgAsDataUrl('assets/ear_anterior.svg')
        .then((url) => {
          if (active) setAnteriorDataUrl(url);
        })
        .catch(() => undefined);

      void loadSvgAsDataUrl('assets/ear_posterior.svg')
        .then((url) => {
          if (active) setPosteriorDataUrl(url);
        })
        .catch(() => undefined);

      return () => {
        active = false;
      };
    }, []);

    // Contagem de estímulos para a legenda
    const stimulusCounts = useMemo(() => {
      const counts = new Map<StimulusType, number>();
      for (const p of points) {
        counts.set(p.stimulus_type, (counts.get(p.stimulus_type) ?? 0) + 1);
      }
      return Array.from(counts.entries());
    }, [points]);

    const internalCount = useMemo(
      () => points.filter((p) => p.surface === 'internal').length,
      [points]
    );

    const pointsWithNotes = useMemo(
      () =>
        points
          .map((p, idx) => ({ p, num: idx + 1 }))
          .filter(({ p }) => p.note.trim().length > 0),
      [points]
    );

    const contactItems = [
      therapistProfile.whatsapp ? `WhatsApp: ${therapistProfile.whatsapp}` : null,
      therapistProfile.email ? `E-mail: ${therapistProfile.email}` : null,
      therapistProfile.instagram ? `Instagram: ${therapistProfile.instagram}` : null,
    ].filter(Boolean);

    return (
      <div
        ref={ref}
        className={`flex flex-col justify-between bg-white text-slate-900 ${
          forPrintPortal
            ? 'mx-auto w-full max-w-[794px] min-h-[1080px] p-6'
            : 'w-[794px] min-h-[1115px] border border-slate-200 p-8 shadow-sm'
        }`}
      >
        {/* 1. CABEÇALHO DA CLÍNICA E DADOS DO ATENDIMENTO (Seção 6.3) */}
        <div>
          <header className="flex items-center justify-between gap-4 border-b-2 border-slate-800 pb-4">
            <div className="flex items-center gap-3.5">
              {therapistProfile.logo_data_url ? (
                <img
                  src={therapistProfile.logo_data_url}
                  alt="Logo da Clínica"
                  className={`h-16 w-16 rounded-xl border border-slate-200 object-contain p-1 ${
                    economicMode ? 'grayscale contrast-125' : ''
                  }`}
                />
              ) : (
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl text-white ${
                    economicMode ? 'bg-slate-900' : 'bg-teal-700'
                  }`}
                >
                  <Ear className="h-7 w-7" />
                </div>
              )}

              <div>
                <h1 className="text-base font-extrabold uppercase tracking-wide text-slate-900">
                  Protocolo de Auriculoterapia
                </h1>
                {therapistProfile.clinic_name && (
                  <p className="text-xs font-semibold text-slate-700">
                    {therapistProfile.clinic_name}
                  </p>
                )}
                <p className="text-xs text-slate-600">{therapistProfile.full_name}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-right text-xs">
              {patientDisplayName && (
                <p className="text-sm font-bold text-slate-900">
                  Paciente: {patientDisplayName}
                </p>
              )}
              <p className="mt-0.5 font-medium text-slate-700">
                Data: <strong>{formatBrDate(sessionDate)}</strong> • Orelha:{' '}
                <strong>{earSide === 'right' ? 'Direita' : 'Esquerda'}</strong>
              </p>
              {sessionTitle && (
                <p className="mt-0.5 text-[11px] text-slate-500">{sessionTitle}</p>
              )}
            </div>
          </header>

          {/* 2. PALCO VETORIAL DA ORELHA */}
          <section className="my-4">
            {faceSelection === 'both' ? (
              <div className="space-y-2">
                <SingleEarDiagram
                  face="anterior"
                  earSide={earSide}
                  allPoints={points}
                  earDataUrl={anteriorDataUrl}
                  economicMode={economicMode}
                  compact
                />
                <SingleEarDiagram
                  face="posterior"
                  earSide={earSide}
                  allPoints={points}
                  earDataUrl={posteriorDataUrl}
                  economicMode={economicMode}
                  compact
                />
              </div>
            ) : (
              <SingleEarDiagram
                face={faceSelection}
                earSide={earSide}
                allPoints={points}
                earDataUrl={
                  faceSelection === 'anterior' ? anteriorDataUrl : posteriorDataUrl
                }
                economicMode={economicMode}
              />
            )}
          </section>
        </div>

        {/* 3. LEGENDA DE ESTÍMULOS, NOTAS E ORIENTAÇÕES AO PACIENTE */}
        <div className="space-y-3">
          <section className="rounded-2xl border border-slate-300 bg-slate-50/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                Legenda de Estímulos ({points.length}{' '}
                {points.length === 1 ? 'ponto' : 'pontos'})
              </span>

              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-800">
                {stimulusCounts.map(([stimKey, qty]) => {
                  const meta = STIMULUS_META[stimKey];
                  return (
                    <span key={stimKey} className="inline-flex items-center gap-1">
                      <span
                        style={{ color: economicMode ? '#0f172a' : meta.fillHex }}
                        className="text-sm font-bold"
                      >
                        {meta.symbol}
                      </span>
                      <span>
                        {meta.shortLabel} ({qty})
                      </span>
                    </span>
                  );
                })}

                {internalCount > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <span className="inline-block h-3 w-3 rounded-full border-2 border-dashed border-slate-800 bg-white" />
                    <span>Ponto Interno ({internalCount})</span>
                  </span>
                )}
              </div>
            </div>

            {pointsWithNotes.length > 0 && (
              <div className="mt-2.5 border-b border-slate-200 pb-2.5 text-[11px] text-slate-700">
                <span className="font-bold text-slate-800">Observações dos pontos: </span>
                {pointsWithNotes.map(({ p, num }, idx) => (
                  <span key={p.point_id}>
                    {idx > 0 ? ' • ' : ''}
                    <strong>
                      {num}. {p.label}:
                    </strong>{' '}
                    {p.note}
                  </span>
                ))}
              </div>
            )}

            {includeClinicalNotes && (chiefComplaint || clinicalNotes) && (
              <div className="mt-2.5 border-b border-slate-200 pb-2.5 text-[11px] text-slate-700">
                {chiefComplaint && (
                  <p>
                    <strong>Queixa Principal:</strong> {chiefComplaint}
                  </p>
                )}
                {clinicalNotes && (
                  <p className="mt-0.5">
                    <strong>Notas Clínicas:</strong> {clinicalNotes}
                  </p>
                )}
              </div>
            )}

            {patientInstructions.trim() && (
              <div className="mt-2.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Orientações e Cuidados
                </span>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-800">
                  {patientInstructions}
                </p>
              </div>
            )}
          </section>

          {/* 4. RODAPÉ DO TERAPEUTA (Seção 6.3) */}
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-300 pt-2.5 text-[11px] font-medium text-slate-600">
            <span className="font-bold text-slate-800">
              {therapistProfile.full_name}
              {therapistProfile.clinic_name ? ` — ${therapistProfile.clinic_name}` : ''}
            </span>
            {contactItems.length > 0 && <span>{contactItems.join('  |  ')}</span>}
          </footer>
        </div>
      </div>
    );
  }
);

PrintableSheet.displayName = 'PrintableSheet';
