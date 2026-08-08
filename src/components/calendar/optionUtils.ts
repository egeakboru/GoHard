import type { CalendarFeature, CalendarOption } from '../../types';

function id(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function newOption(label = ''): CalendarOption {
  return { id: id(), label, options: [] };
}

export function newFeature(name = ''): CalendarFeature {
  return { id: id(), name, options: [] };
}

// Boş label'lı seçenekleri kaldırır, alt seçenekleri de recursive temizler.
export function pruneOptions(options: CalendarOption[] | undefined): CalendarOption[] {
  if (!options) return [];
  return options
    .map((o) => ({ ...o, options: pruneOptions(o.options) }))
    .filter((o) => o.label.trim().length > 0);
}

// Boş feature/seçenek temizliği.
export function pruneFeatures(features: CalendarFeature[]): CalendarFeature[] {
  return features
    .map((f) => ({ ...f, name: f.name.trim(), options: pruneOptions(f.options) }))
    .filter((f) => f.name.length > 0);
}

/** Ağaçtaki tüm option ID'lerini (özyinelemeli) düz liste olarak döner. */
export function collectOptionIds(options: CalendarOption[] | undefined): string[] {
  if (!options) return [];
  const ids: string[] = [];
  for (const o of options) {
    ids.push(o.id);
    ids.push(...collectOptionIds(o.options));
  }
  return ids;
}

/** Şablon ağacında karşılığı olmayan seçili ID'leri düşürür (şablon güncellenmiş olabilir). */
export function pruneSelectedIds(
  features: CalendarFeature[],
  selectedIds: string[] | undefined,
): string[] {
  if (!selectedIds) return [];
  const valid = new Set<string>();
  features.forEach((f) => collectOptionIds(f.options).forEach((id) => valid.add(id)));
  return selectedIds.filter((id) => valid.has(id));
}

/**
 * Verilen ID seti ile ağacı süzer: sadece seçili node'lar veya seçili
 * bir çocuğa ulaşan ata node'lar (yol üzerindekiler) kalır.
 */
export function filterTreeBySelection(
  options: CalendarOption[] | undefined,
  selectedIds: Set<string>,
): CalendarOption[] {
  if (!options) return [];
  const out: CalendarOption[] = [];
  for (const o of options) {
    const childrenFiltered = filterTreeBySelection(o.options, selectedIds);
    if (selectedIds.has(o.id) || childrenFiltered.length > 0) {
      out.push({ ...o, options: childrenFiltered });
    }
  }
  return out;
}
