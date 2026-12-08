import type { Coords2D, EarFace, EarSide, LabelSide, PointSurface } from '../types/catalog';

export const SVG_EAR_WIDTH = 1000;
export const SVG_EAR_HEIGHT = 1400;

/**
 * Garante que o valor permaneça estritamente no intervalo normalizado [0.0, 1.0]
 */
export function clampNormalized(value: number): number {
  const clamped = Math.max(0, Math.min(1, value));
  return Number(clamped.toFixed(4));
}

/**
 * Espelhamento horizontal matemático (ADR-04 / Seção 5.1):
 * O catálogo armazena apenas a orelha direita (reference_ear: "right").
 * Para renderizar a orelha esquerda: x' = 1.0 - x.
 */
export function mirrorX(canonicalX: number, earSide: EarSide): number {
  const safeX = clampNormalized(canonicalX);
  return earSide === 'left' ? Number((1.0 - safeX).toFixed(4)) : safeX;
}

/**
 * Converte uma coordenada X exibida na tela de volta para a coordenada canônica (orelha direita).
 * Essencial ao adicionar "+ Ponto Livre" quando a orelha esquerda está ativa.
 */
export function unmirrorX(displayX: number, earSide: EarSide): number {
  const safeX = clampNormalized(displayX);
  return earSide === 'left' ? Number((1.0 - safeX).toFixed(4)) : safeX;
}

/**
 * Espelha o lado preferencial do rótulo quando a orelha esquerda está ativa,
 * evitando que linhas-guia cruzem toda a largura da orelha.
 */
export function getEffectiveLabelSide(
  preferredSide: LabelSide | undefined,
  displayX: number,
  earSide: EarSide
): LabelSide {
  if (displayX < 0.36) return 'left';
  if (displayX > 0.64) return 'right';

  if (preferredSide) {
    if (earSide === 'left') {
      return preferredSide === 'left' ? 'right' : 'left';
    }
    return preferredSide;
  }

  return displayX < 0.5 ? 'left' : 'right';
}

/**
 * Converte coordenadas normalizadas [0..1] para coordenadas do viewBox [0..1000, 0..1400].
 */
export function normalizedToSvg(
  coords: Coords2D,
  earSide: EarSide
): { svgX: number; svgY: number; displayX: number; displayY: number } {
  const displayX = mirrorX(coords.x, earSide);
  const displayY = clampNormalized(coords.y);
  return {
    displayX,
    displayY,
    svgX: Number((displayX * SVG_EAR_WIDTH).toFixed(2)),
    svgY: Number((displayY * SVG_EAR_HEIGHT).toFixed(2)),
  };
}

/**
 * Converte um clique no SVG (no espaço 0..1000 x 0..1400) para coordenadas canônicas normalizadas [0..1].
 */
export function svgToCanonicalNormalized(
  svgX: number,
  svgY: number,
  earSide: EarSide
): Coords2D {
  const displayX = clampNormalized(svgX / SVG_EAR_WIDTH);
  const displayY = clampNormalized(svgY / SVG_EAR_HEIGHT);
  return {
    x: unmirrorX(displayX, earSide),
    y: displayY,
  };
}

/**
 * Verifica se o ponto pertence à vista atualmente exibida (Frente inclui 'anterior' e 'internal').
 */
export function isPointVisibleOnFace(surface: PointSurface, activeFace: EarFace): boolean {
  if (activeFace === 'anterior') {
    return surface === 'anterior' || surface === 'internal';
  }
  return surface === 'posterior';
}
