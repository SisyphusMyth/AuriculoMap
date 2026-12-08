import { toBlob } from 'html-to-image';
import type { EarSide } from '../types/catalog';

export type PatientPrivacyMode = 'full' | 'first_name' | 'initials' | 'hidden';

/**
 * Formata o nome do paciente segundo a opção de privacidade / LGPD (ADR-04 item 4).
 */
export function formatPatientDisplayName(
  rawName: string,
  mode: PatientPrivacyMode
): string {
  const trimmed = rawName.trim();
  if (!trimmed || trimmed === 'Atendimento Avulso' || mode === 'hidden') {
    return mode === 'hidden' ? '' : trimmed;
  }

  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';

  if (mode === 'first_name') {
    return parts[0];
  }

  if (mode === 'initials') {
    const ignored = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
    return parts
      .filter((p) => !ignored.has(p.toLowerCase()))
      .map((p) => `${p[0].toUpperCase()}.`)
      .join(' ');
  }

  return trimmed;
}

/**
 * Gera o nome padronizado do arquivo PNG conforme Seção 5.2 e 7.3:
 * `YYYY-MM-DD_NomePaciente_Orelha.png` (ex.: `2026-12-08_Joao_Direita.png`).
 */
export function buildExportPngFilename(params: {
  sessionDate: string;
  patientDisplayName: string;
  earSide: EarSide;
}): string {
  const safeDate = params.sessionDate || new Date().toISOString().slice(0, 10);
  const rawPatient = params.patientDisplayName.trim() || 'Protocolo';

  const cleanPatient = rawPatient
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);

  const sideLabel = params.earSide === 'right' ? 'Direita' : 'Esquerda';
  return `${safeDate}_${cleanPatient || 'Paciente'}_${sideLabel}.png`;
}

/**
 * Renderiza o componente `<PrintableSheet />` em um Blob PNG nítido (pixelRatio: 2.5).
 */
export async function generateSheetPngBlob(element: HTMLElement): Promise<Blob> {
  const blob = await toBlob(element, {
    pixelRatio: 2.5,
    backgroundColor: '#ffffff',
    cacheBust: false,
  });

  if (!blob) {
    throw new Error('Não foi possível gerar a imagem PNG da ficha.');
  }

  return blob;
}

/**
 * Verifica se o navegador (especialmente Android / iOS) suporta envio direto de arquivos PNG
 * via Web Share API para WhatsApp ou Google Drive.
 */
export function supportsNativeFileShare(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }

  try {
    const probe = new File([new Uint8Array([137, 80, 78, 71])], 'probe.png', {
      type: 'image/png',
    });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function sharePngViaWebShare(params: {
  filename: string;
  blob: Blob;
  title: string;
}): Promise<boolean> {
  if (typeof navigator.share !== 'function') return false;

  const pngFile = new File([params.blob], params.filename, { type: 'image/png' });
  if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [pngFile] })) {
    return false;
  }

  await navigator.share({
    title: params.title,
    files: [pngFile],
  });
  return true;
}

export function downloadPngBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
