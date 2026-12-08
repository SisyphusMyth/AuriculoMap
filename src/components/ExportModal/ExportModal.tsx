import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  HardDriveDownload,
  Printer,
  Share2,
  Shield,
  Sliders,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { EarFace, EarSide } from '../../types/catalog';
import type { SessionPoint } from '../../types/clinical';
import { isPointVisibleOnFace } from '../../utils/coordinates';
import {
  buildExportPngFilename,
  downloadPngBlob,
  formatPatientDisplayName,
  generateSheetPngBlob,
  sharePngViaWebShare,
  supportsNativeFileShare,
  type PatientPrivacyMode,
} from '../../utils/exportImage';
import { PrintableSheet, type ExportFaceSelection } from './PrintableSheet';

export interface ExportProtocolSnapshot {
  patientName: string;
  sessionTitle: string;
  sessionDate: string;
  earSide: EarSide;
  activeFace: EarFace;
  points: SessionPoint[];
  chiefComplaint: string;
  clinicalNotes: string;
}

interface ExportModalProps {
  snapshot: ExportProtocolSnapshot;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ snapshot, onClose }) => {
  const {
    therapistProfile,
    linkedFolderName,
    saveExportPngToDriveFolder,
  } = useAppStore();

  const sheetCaptureRef = useRef<HTMLDivElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  const hasAnteriorPoints = useMemo(
    () => snapshot.points.some((p) => isPointVisibleOnFace(p.surface, 'anterior')),
    [snapshot.points]
  );
  const hasPosteriorPoints = useMemo(
    () => snapshot.points.some((p) => isPointVisibleOnFace(p.surface, 'posterior')),
    [snapshot.points]
  );

  const [faceSelection, setFaceSelection] = useState<ExportFaceSelection>(() => {
    if (hasAnteriorPoints && hasPosteriorPoints) return 'both';
    if (hasPosteriorPoints && !hasAnteriorPoints) return 'posterior';
    return snapshot.activeFace;
  });

  const [economicMode, setEconomicMode] = useState(false);
  const [privacyMode, setPrivacyMode] = useState<PatientPrivacyMode>('full');
  const [includeClinicalNotes, setIncludeClinicalNotes] = useState(false);
  const [instructions, setInstructions] = useState(
    therapistProfile.default_instructions
  );
  const [previewScale, setPreviewScale] = useState(0.72);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const canWebShare = useMemo(() => supportsNativeFileShare(), []);

  // Ajusta escala visual da folha A4 (794px) para caber perfeitamente na tela (inclusive Mobile 375px)
  useEffect(() => {
    const updateScale = () => {
      const containerWidth = previewContainerRef.current?.clientWidth ?? window.innerWidth;
      const targetScale = Math.min(0.88, Math.max(0.36, (containerWidth - 32) / 794));
      setPreviewScale(Number(targetScale.toFixed(3)));
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const formattedPatientName = useMemo(
    () => formatPatientDisplayName(snapshot.patientName, privacyMode),
    [snapshot.patientName, privacyMode]
  );

  const pngFilename = useMemo(
    () =>
      buildExportPngFilename({
        sessionDate: snapshot.sessionDate,
        patientDisplayName: formattedPatientName || 'Protocolo',
        earSide: snapshot.earSide,
      }),
    [snapshot.sessionDate, formattedPatientName, snapshot.earSide]
  );

  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadPng = async () => {
    if (!sheetCaptureRef.current) return;
    try {
      setBusyAction('png');
      setFeedback(null);
      const blob = await generateSheetPngBlob(sheetCaptureRef.current);

      if (linkedFolderName) {
        try {
          const savedPath = await saveExportPngToDriveFolder(pngFilename, blob);
          setFeedback({
            type: 'success',
            text: `PNG salvo diretamente na pasta vinculada (${savedPath})!`,
          });
          return;
        } catch {
          // Fallback automático para download padrão caso a permissão da pasta tenha expirado
        }
      }

      downloadPngBlob(pngFilename, blob);
      setFeedback({
        type: 'success',
        text: `Imagem ${pngFilename} gerada em alta resolução!`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Falha ao gerar imagem PNG.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDirectDownloadOnly = async () => {
    if (!sheetCaptureRef.current) return;
    try {
      setBusyAction('download');
      setFeedback(null);
      const blob = await generateSheetPngBlob(sheetCaptureRef.current);
      downloadPngBlob(pngFilename, blob);
      setFeedback({
        type: 'success',
        text: `Download de ${pngFilename} concluído!`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Falha ao baixar PNG.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleNativeShare = async () => {
    if (!sheetCaptureRef.current) return;
    try {
      setBusyAction('share');
      setFeedback(null);
      const blob = await generateSheetPngBlob(sheetCaptureRef.current);
      const shared = await sharePngViaWebShare({
        filename: pngFilename,
        blob,
        title: `Protocolo de Auriculoterapia — ${formattedPatientName || 'AuriculoMap'}`,
      });
      if (!shared) {
        downloadPngBlob(pngFilename, blob);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível compartilhar.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const sheetProps = {
    therapistProfile,
    patientDisplayName: formattedPatientName,
    sessionTitle: snapshot.sessionTitle,
    sessionDate: snapshot.sessionDate,
    earSide: snapshot.earSide,
    faceSelection,
    points: snapshot.points,
    chiefComplaint: snapshot.chiefComplaint,
    clinicalNotes: snapshot.clinicalNotes,
    patientInstructions: instructions,
    economicMode,
    includeClinicalNotes,
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/60 backdrop-blur-sm">
        {/* Barra Superior do Modal de Exportação */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              Exportar Protocolo (PDF A4 Vetorial / Imagem PNG)
            </h2>
            <p className="text-[11px] text-slate-500">
              Arquivo: <code className="rounded bg-slate-100 px-1">{pngFilename}</code>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Botão Imprimir / PDF A4 */}
            <button
              type="button"
              onClick={handlePrintPdf}
              disabled={Boolean(busyAction)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50"
            >
              <Printer className="h-4 w-4 text-teal-700" />
              <span>Imprimir / PDF A4</span>
            </button>

            {/* Botão PNG (Grava em exports/ se pasta vinculada, ou baixa direto) */}
            <button
              type="button"
              onClick={() => void handleDownloadPng()}
              disabled={Boolean(busyAction)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
            >
              {linkedFolderName ? (
                <>
                  <HardDriveDownload className="h-4 w-4" />
                  <span>
                    {busyAction === 'png'
                      ? 'Gravando...'
                      : `Salvar PNG em ${linkedFolderName}/exports`}
                  </span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>{busyAction === 'png' ? 'Gerando PNG...' : 'Baixar PNG Alta Res.'}</span>
                </>
              )}
            </button>

            {linkedFolderName && (
              <button
                type="button"
                onClick={() => void handleDirectDownloadOnly()}
                disabled={Boolean(busyAction)}
                title="Baixar cópia avulsa do PNG no navegador"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Botão Nativo Web Share API (Celular: WhatsApp / Google Drive em 1 toque) */}
            {canWebShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                disabled={Boolean(busyAction)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
              >
                <Share2 className="h-4 w-4" />
                <span>WhatsApp / Drive</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Fechar pré-visualização"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold ${
              feedback.type === 'error'
                ? 'bg-rose-600 text-white'
                : 'bg-emerald-700 text-white'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Corpo do Modal: Controles Laterais + Pré-Visualização A4 */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
          {/* Painel de Opções de Exportação */}
          <aside className="w-full shrink-0 space-y-3 overflow-y-auto border-b border-slate-200 bg-white p-4 custom-scrollbar lg:w-80 lg:border-b-0 lg:border-r">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Sliders className="h-3.5 w-3.5 text-teal-700" />
              <span>Opções da Ficha</span>
            </div>

            {/* Modo Econômico (Escala de Cinza) */}
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-teal-300">
              <input
                type="checkbox"
                checked={economicMode}
                onChange={(e) => setEconomicMode(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <div>
                <span className="block text-xs font-bold text-slate-900">
                  Modo Econômico (Escala de Cinza)
                </span>
                <span className="text-[11px] text-slate-500">
                  Orelha em tons de cinza para impressão barata com alto contraste nos pinos e
                  textos.
                </span>
              </div>
            </label>

            {/* Privacidade / LGPD do Nome do Paciente (ADR-04) */}
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                <Shield className="h-3.5 w-3.5 text-teal-700" />
                <span>Privacidade do Paciente (LGPD)</span>
              </label>
              <select
                value={privacyMode}
                onChange={(e) => setPrivacyMode(e.target.value as PatientPrivacyMode)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="full">Nome completo</option>
                <option value="first_name">Apenas primeiro nome</option>
                <option value="initials">Apenas iniciais (ex.: J. S.)</option>
                <option value="hidden">Ocultar nome na ficha</option>
              </select>
            </div>

            {/* Vista Impressa */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Vista da Orelha na Folha
              </label>
              <select
                value={faceSelection}
                onChange={(e) => setFaceSelection(e.target.value as ExportFaceSelection)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="anterior">Vista Anterior (Frente + Internos)</option>
                <option value="posterior">Vista Posterior (Verso)</option>
                <option value="both">Frente + Verso na mesma folha</option>
              </select>
            </div>

            {/* Incluir queixa/notas clínicas */}
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={includeClinicalNotes}
                onChange={(e) => setIncludeClinicalNotes(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>Incluir queixa e notas clínicas</span>
            </label>

            {/* Orientações editáveis para esta impressão */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Orientações Impressas na Ficha
              </label>
              <textarea
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full resize-none rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </aside>

          {/* Área de Pré-Visualização da Folha A4 */}
          <div
            ref={previewContainerRef}
            className="flex-1 overflow-auto bg-slate-200/90 p-4 custom-scrollbar"
          >
            <div
              className="mx-auto origin-top"
              style={{
                width: `${Math.round(794 * previewScale)}px`,
                height: `${Math.round(1125 * previewScale)}px`,
              }}
            >
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                  width: '794px',
                }}
              >
                {/* Nó sem transform capturado pelo html-to-image em alta resolução (1985x2808px) */}
                <PrintableSheet ref={sheetCaptureRef} {...sheetProps} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Portal oculto dedicado exclusivamente ao @media print vetorial */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="auriculomap-print-only">
            <PrintableSheet {...sheetProps} forPrintPortal />
          </div>,
          document.body
        )}
    </>
  );
};
