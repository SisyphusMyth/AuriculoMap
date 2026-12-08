import Fuse from 'fuse.js';
import type { AnatomicalZone, BodySystem, CatalogPoint } from '../types/catalog';

/**
 * Remove acentos e converte para minúsculas para busca tolerante (ex.: "calcaneo" -> "Calcâneo").
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

interface SearchableCatalogItem {
  raw: CatalogPoint;
  normName: string;
  normCode: string;
  normAliases: string[];
  normZone: string;
  normBodyParts: string[];
  normIndications: string[];
  normNotes: string;
}

export interface CatalogFilterOptions {
  query: string;
  bodySystem: BodySystem | 'all';
  anatomicalZone: AnatomicalZone | 'all';
}

export function createCatalogSearcher(points: CatalogPoint[]) {
  const indexed: SearchableCatalogItem[] = points.map((p) => ({
    raw: p,
    normName: normalizeSearchText(p.name),
    normCode: normalizeSearchText(p.code),
    normAliases: p.aliases.map(normalizeSearchText),
    normZone: normalizeSearchText(p.anatomical_zone_label),
    normBodyParts: p.body_parts.map(normalizeSearchText),
    normIndications: p.indications.map(normalizeSearchText),
    normNotes: normalizeSearchText(p.clinical_notes),
  }));

  const fuse = new Fuse(indexed, {
    includeScore: true,
    threshold: 0.34,
    ignoreLocation: true,
    minMatchCharLength: 2,
    keys: [
      { name: 'normName', weight: 3.0 },
      { name: 'normAliases', weight: 2.5 },
      { name: 'normBodyParts', weight: 2.0 },
      { name: 'normIndications', weight: 2.2 },
      { name: 'normZone', weight: 1.2 },
      { name: 'normCode', weight: 1.5 },
      { name: 'normNotes', weight: 0.8 },
    ],
  });

  return function searchCatalog({
    query,
    bodySystem,
    anatomicalZone,
  }: CatalogFilterOptions): CatalogPoint[] {
    const cleanQuery = normalizeSearchText(query);

    let candidates: CatalogPoint[];
    if (!cleanQuery) {
      candidates = points;
    } else {
      candidates = fuse.search(cleanQuery).map((res) => res.item.raw);
    }

    return candidates.filter((point) => {
      if (bodySystem !== 'all' && point.body_system !== bodySystem) {
        return false;
      }
      if (anatomicalZone !== 'all' && point.anatomical_zone !== anatomicalZone) {
        return false;
      }
      return true;
    });
  };
}
