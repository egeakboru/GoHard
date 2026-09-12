import { inputBase } from '../../lib/ui';
import { unitOf } from '../../lib/activities';
import { metricIsNumeric, type ActivityMetric, type MetricValue } from '../../types';

/**
 * Kayıt formundaki dinamik alanlar. Aktivitenin metrik tanımına bakıp doğru
 * girdiyi çizer — koşuda "kaç km", gitarda "hangi parça". Bileşen hiçbir
 * aktiviteyi ismen tanımaz.
 *
 * Taslak her zaman string tutar; sayıya çevirme kaydederken tek yerde yapılır
 * (bkz. draftToValues).
 */

export type MetricDraft = Record<string, string>;

interface Props {
  metrics: ActivityMetric[];
  draft: MetricDraft;
  onChange: (draft: MetricDraft) => void;
}

/** Sayısal alanlarda virgül de kabul edilir; harf girilemez. */
function cleanNumeric(value: string, allowDecimal: boolean): string {
  const replaced = value.replace(',', '.');
  const filtered = allowDecimal
    ? replaced.replace(/[^0-9.]/g, '')
    : replaced.replace(/[^0-9]/g, '');
  // Birden fazla nokta yazılmasını engelle.
  const parts = filtered.split('.');
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : filtered;
}

export function draftFromValues(
  metrics: ActivityMetric[],
  values: Record<string, MetricValue> | undefined,
): MetricDraft {
  const draft: MetricDraft = {};
  for (const m of metrics) {
    const v = values?.[m.id];
    if (v === undefined || v === null) continue;
    draft[m.id] = m.kind === 'bool' ? (v ? '1' : '') : String(v);
  }
  return draft;
}

export function draftToValues(
  metrics: ActivityMetric[],
  draft: MetricDraft,
): Record<string, MetricValue> {
  const values: Record<string, MetricValue> = {};
  for (const m of metrics) {
    const raw = (draft[m.id] ?? '').trim();
    if (m.kind === 'bool') {
      if (raw === '1') values[m.id] = true;
      continue;
    }
    if (raw === '') continue;
    if (metricIsNumeric(m.kind)) {
      const n = Number(raw.replace(',', '.'));
      if (Number.isFinite(n)) values[m.id] = n;
      continue;
    }
    values[m.id] = raw;
  }
  return values;
}

/** Zorunlu işaretli ama boş bırakılmış ilk metriğin etiketi. */
export function missingRequired(
  metrics: ActivityMetric[],
  draft: MetricDraft,
): string | null {
  for (const m of metrics) {
    if (!m.required) continue;
    if (m.kind === 'bool') continue;
    if (!(draft[m.id] ?? '').trim()) return m.label;
  }
  return null;
}

export default function MetricFields({ metrics, draft, onChange }: Props) {
  if (metrics.length === 0) return null;

  const set = (id: string, value: string) => onChange({ ...draft, [id]: value });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {metrics.map((m) => {
        const unit = unitOf(m);
        const value = draft[m.id] ?? '';

        if (m.kind === 'bool') {
          return (
            <label
              key={m.id}
              className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2 dark:text-slate-200"
            >
              <input
                type="checkbox"
                checked={value === '1'}
                onChange={(e) => set(m.id, e.target.checked ? '1' : '')}
                className="rounded"
              />
              {m.label}
            </label>
          );
        }

        return (
          <label key={m.id} className="text-sm text-slate-700 dark:text-slate-200">
            <span className="flex items-center gap-1">
              {m.label}
              {unit && (
                <span className="text-xs text-slate-400 dark:text-slate-500">({unit})</span>
              )}
              {m.required && <span className="text-red-500">*</span>}
            </span>

            {m.kind === 'option' ? (
              <select
                value={value}
                onChange={(e) => set(m.id, e.target.value)}
                className={`${inputBase} mt-1`}
              >
                <option value="">—</option>
                {(m.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : m.kind === 'text' ? (
              <input
                value={value}
                onChange={(e) => set(m.id, e.target.value)}
                className={`${inputBase} mt-1`}
              />
            ) : m.kind === 'rating' ? (
              <input
                type="number"
                min={1}
                max={10}
                value={value}
                onChange={(e) => set(m.id, e.target.value)}
                className={`${inputBase} mt-1`}
              />
            ) : (
              <input
                inputMode="decimal"
                value={value}
                onChange={(e) =>
                  set(m.id, cleanNumeric(e.target.value, m.kind !== 'count'))
                }
                className={`${inputBase} mt-1`}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
