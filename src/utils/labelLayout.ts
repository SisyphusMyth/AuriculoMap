import type { EarSide, LabelSide } from '../types/catalog';
import type { SessionPoint } from '../types/clinical';
import {
  getEffectiveLabelSide,
  normalizedToSvg,
  SVG_EAR_HEIGHT,
  SVG_EAR_WIDTH,
} from './coordinates';

export interface ComputedLeaderLabel {
  point: SessionPoint;
  side: LabelSide;
  indexNumber: number;
  /** Coordenada real do pino no SVG */
  pinSvgX: number;
  pinSvgY: number;
  /** Coordenada do cotovelo intermediário da linha-guia */
  elbowSvgX: number;
  /** Coordenada final onde a linha toca a caixa de texto */
  anchorSvgX: number;
  /** Posição Y ajustada após relaxamento anti-colisão */
  labelSvgY: number;
  /** Texto formatado (inclui prefixo "(Interno)" quando aplicável, conforme ADR-04) */
  displayText: string;
}

const MIN_NORMALIZED_Y = 0.055;
const MAX_NORMALIZED_Y = 0.945;
const DEFAULT_MIN_DELTA_Y = 0.045;

interface WorkingItem {
  point: SessionPoint;
  indexNumber: number;
  side: LabelSide;
  pinSvgX: number;
  pinSvgY: number;
  origY: number;
  adjustedY: number;
}

/**
 * Resolve colisões verticais de uma coluna (esquerda ou direita) mantendo a ordem de Y original
 * conforme Seção 7.1 do documento de arquitetura.
 */
function relaxColumn(items: WorkingItem[], minDeltaY: number): void {
  if (items.length === 0) return;

  // Ordenar crescentemente pelo Y original
  items.sort((a, b) => a.origY - b.origY);

  // Caso haja mais pontos que o espaço disponível com minDeltaY padrão, compacta proporcionalmente
  const availableSpan = MAX_NORMALIZED_Y - MIN_NORMALIZED_Y;
  const effectiveDelta =
    items.length > 1
      ? Math.min(minDeltaY, availableSpan / (items.length - 1))
      : minDeltaY;

  // Inicializa com Y original respeitando o topo mínimo
  items[0].adjustedY = Math.max(MIN_NORMALIZED_Y, items[0].origY);

  // Passo 1: Propagação para baixo (evita sobreposição com o item anterior)
  for (let i = 1; i < items.length; i++) {
    const minAllowed = items[i - 1].adjustedY + effectiveDelta;
    items[i].adjustedY = Math.max(items[i].origY, minAllowed);
  }

  // Passo 2: Se o último item ultrapassar MAX_NORMALIZED_Y (0.945), desloca de baixo para cima
  const overflow = items[items.length - 1].adjustedY - MAX_NORMALIZED_Y;
  if (overflow > 0) {
    items[items.length - 1].adjustedY = MAX_NORMALIZED_Y;
    for (let i = items.length - 2; i >= 0; i--) {
      const maxAllowed = items[i + 1].adjustedY - effectiveDelta;
      items[i].adjustedY = Math.min(items[i].adjustedY, maxAllowed);
    }
    // Garante limite superior absoluto
    if (items[0].adjustedY < MIN_NORMALIZED_Y) {
      items[0].adjustedY = MIN_NORMALIZED_Y;
      for (let i = 1; i < items.length; i++) {
        items[i].adjustedY = Math.max(
          items[i].adjustedY,
          items[i - 1].adjustedY + effectiveDelta
        );
      }
    }
  }
}

/**
 * Calcula o layout anti-colisão de rótulos (Leader Lines) para todos os pontos visíveis.
 */
export function computeLeaderLabels(
  visiblePoints: Array<{ point: SessionPoint; orderIndex: number }>,
  earSide: EarSide,
  minDeltaY: number = DEFAULT_MIN_DELTA_Y
): ComputedLeaderLabel[] {
  const leftColumn: WorkingItem[] = [];
  const rightColumn: WorkingItem[] = [];

  for (const { point, orderIndex } of visiblePoints) {
    const { displayX, displayY, svgX, svgY } = normalizedToSvg(point.coords_2d, earSide);
    const side = getEffectiveLabelSide(point.preferred_label_side, displayX, earSide);

    const item: WorkingItem = {
      point,
      indexNumber: orderIndex,
      side,
      pinSvgX: svgX,
      pinSvgY: svgY,
      origY: displayY,
      adjustedY: displayY,
    };

    if (side === 'left') {
      leftColumn.push(item);
    } else {
      rightColumn.push(item);
    }
  }

  relaxColumn(leftColumn, minDeltaY);
  relaxColumn(rightColumn, minDeltaY);

  // Margens simétricas externas à silhueta anatômica [56..944] no viewBox [0..1000]
  const LEFT_ANCHOR_X = 22;
  const LEFT_ELBOW_X = 46;
  const RIGHT_ANCHOR_X = SVG_EAR_WIDTH - 22; // 978
  const RIGHT_ELBOW_X = SVG_EAR_WIDTH - 46; // 954

  const formatLabelText = (p: SessionPoint): string => {
    const hasInternalPrefix = p.label.toLowerCase().includes('interno');
    if (p.surface === 'internal' && !hasInternalPrefix) {
      return `(Interno) ${p.label}`;
    }
    return p.label;
  };

  const buildResult = (items: WorkingItem[]): ComputedLeaderLabel[] =>
    items.map((item) => {
      const labelSvgY = Number((item.adjustedY * SVG_EAR_HEIGHT).toFixed(2));
      const anchorSvgX = item.side === 'left' ? LEFT_ANCHOR_X : RIGHT_ANCHOR_X;
      const elbowSvgX = item.side === 'left' ? LEFT_ELBOW_X : RIGHT_ELBOW_X;

      return {
        point: item.point,
        side: item.side,
        indexNumber: item.indexNumber,
        pinSvgX: item.pinSvgX,
        pinSvgY: item.pinSvgY,
        elbowSvgX,
        anchorSvgX,
        labelSvgY,
        displayText: formatLabelText(item.point),
      };
    });

  return [...buildResult(leftColumn), ...buildResult(rightColumn)];
}
