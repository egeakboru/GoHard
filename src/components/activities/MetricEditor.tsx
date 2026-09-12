import { inputBase, pressable, focusRing, focusRingNeutral } from '../../lib/ui';
import { DEFAULT_UNIT, uniqueMetricId, unitChoices, unitLabel } from '../../lib/activities';
import {
  METRIC_KINDS,
  METRIC_KIND_LABEL,
  defaultAggregationFor,
  metricIsNumeric,
  type ActivityMetric,
  type MetricKind,
} from '../../types';

interface Props {
  metrics: ActivityMetric[];
  onChange: (metrics: ActivityMetric[]) => void;
  /**
   * Kayıtlı aktivitede zaten var olan metrik kimlikleri. Bunlar log'lardaki
   * `values` anahtarlarıdır → etiket değişse bile kimlik sabit kalmalı,
   * yoksa geçmiş kayıtlar o metriğe bağlanamaz.
   */
  lockedIds: string[];
}

// Birimi olmayan türlerde birim kutusu yerine ne girileceğini söyleyen kısa not.
const KIND_HINT: Partial<Record<MetricKind, string>> = {
  rating: 'Kayıtta 1–10 arası puan girilir.',
  text: 'Kayıtta serbest metin girilir (ör. kitap adı).',
  bool: 'Kayıtta evet / hayır işaretlenir.',
};

const iconBtn =
  `w-7 h-7 grid place-items-center rounded-md text-slate-500 hover:bg-slate-100 ` +
  `hover:text-slate-700 disabled:opacity-30 disabled:hover:bg-transparent ${pressable} ${focusRingNeutral} ` +
  'dark:text-slate-400 dark:hover:bg-slate-600 dark:hover:text-slate-100 dark:focus-visible:ring-offset-slate-800';

/**
 * Ölçü tanımı: ad, tür, birim. Nasıl özetleneceği (toplam, ortalama, rekor…)
 * burada sorulmaz — türden varsayılanı çıkarılır ve istatistik ekranında
 * ölçü başına değiştirilir (bkz. types → defaultAggregationFor).
 */
export default function MetricEditor({ metrics, onChange, lockedIds }: Props) {
  const patch = (index: number, next: Partial<ActivityMetric>) => {
    onChange(metrics.map((m, i) => (i === index ? { ...m, ...next } : m)));
  };

  const changeLabel = (index: number, label: string) => {
    const current = metrics[index];
    // Kilitli olmayan (henüz kaydedilmemiş) metriklerde kimlik etiketi takip eder.
    if (lockedIds.includes(current.id)) {
      patch(index, { label });
      return;
    }
    const taken = metrics.filter((_, i) => i !== index).map((m) => m.id);
    onChange(
      metrics.map((m, i) =>
        i === index ? { ...m, label, id: uniqueMetricId(label || 'metrik', taken) } : m,
      ),
    );
  };

  const changeKind = (index: number, kind: MetricKind) => {
    const current = metrics[index];
    const summarizable = metricIsNumeric(kind) || kind === 'bool';
    patch(index, {
      kind,
      // Birim ve özet türe bağlı: tür değişince ikisi de yeni türün varsayılanına döner.
      unit: DEFAULT_UNIT[kind],
      aggregation: defaultAggregationFor(kind),
      options: kind === 'option' ? (current.options ?? []) : undefined,
      showInSummary: summarizable ? current.showInSummary : false,
    });
  };

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= metrics.length) return;
    const next = [...metrics];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const remove = (index: number) => {
    onChange(metrics.filter((_, i) => i !== index));
  };

  const add = () => {
    const taken = metrics.map((m) => m.id);
    onChange([
      ...metrics,
      {
        id: uniqueMetricId('metrik', taken),
        label: '',
        kind: 'count',
        unit: DEFAULT_UNIT.count,
        aggregation: defaultAggregationFor('count'),
        showInSummary: metrics.length === 0,
      },
    ]);
  };

  return (
    <div className="space-y-3">
      {metrics.length === 0 && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Henüz ölçü yok. Sadece süre tutmak istiyorsan böyle bırakabilirsin.
        </p>
      )}

      {metrics.map((m, i) => {
        const units = unitChoices(m.kind, m.unit);
        const summarizable = metricIsNumeric(m.kind) || m.kind === 'bool';
        const locked = lockedIds.includes(m.id);
        return (
          <div
            // Kimlik etiket yazılırken değiştiği için key olarak kullanılamaz —
            // her tuşta satır yeniden monte olur ve odak kaybolurdu. Satırlar
            // tümüyle kontrollü olduğundan sıra numarası güvenli bir anahtar.
            key={i}
            className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-600 dark:bg-slate-700/40"
          >
            <div className="flex items-center gap-2">
              <input
                value={m.label}
                onChange={(e) => changeLabel(i, e.target.value)}
                placeholder="Ölçü adı (ör. Sayfa)"
                className={`${inputBase} flex-1`}
              />
              <button
                type="button"
                onClick={() => move(i, -1)}
                disabled={i === 0}
                className={iconBtn}
                aria-label="Yukarı taşı"
                title="Yukarı taşı"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={i === metrics.length - 1}
                className={iconBtn}
                aria-label="Aşağı taşı"
                title="Aşağı taşı"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => remove(i)}
                className={`${iconBtn} hover:text-red-600 dark:hover:text-red-400`}
                aria-label="Ölçüyü sil"
                title="Ölçüyü sil"
              >
                ×
              </button>
            </div>

            <div className={`grid ${units.length > 0 ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
              <label className="text-xs text-slate-500 dark:text-slate-400">
                Tür
                <select
                  value={m.kind}
                  onChange={(e) => changeKind(i, e.target.value as MetricKind)}
                  className={`${inputBase} mt-1`}
                >
                  {METRIC_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {METRIC_KIND_LABEL[k]}
                    </option>
                  ))}
                </select>
              </label>

              {units.length > 0 && (
                <label className="text-xs text-slate-500 dark:text-slate-400">
                  Birim
                  <select
                    value={m.unit ?? DEFAULT_UNIT[m.kind]}
                    onChange={(e) => patch(i, { unit: e.target.value })}
                    className={`${inputBase} mt-1`}
                  >
                    {units.map((u) => (
                      <option key={u || 'birimsiz'} value={u}>
                        {unitLabel(u)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {KIND_HINT[m.kind] && (
              <p className="text-[11px] text-slate-400 dark:text-slate-500">{KIND_HINT[m.kind]}</p>
            )}

            {m.kind === 'option' && (
              <label className="block text-xs text-slate-500 dark:text-slate-400">
                Seçenekler (virgülle ayır)
                <input
                  value={(m.options ?? []).join(', ')}
                  onChange={(e) =>
                    patch(i, {
                      options: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="Kolay, Orta, Zor"
                  className={`${inputBase} mt-1`}
                />
              </label>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={!!m.showInSummary}
                  disabled={!summarizable}
                  onChange={(e) => patch(i, { showInSummary: e.target.checked })}
                  className="rounded"
                />
                Kartta göster
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={!!m.required}
                  onChange={(e) => patch(i, { required: e.target.checked })}
                  className="rounded"
                />
                Zorunlu
              </label>
              {locked && (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  kimlik: {m.id}
                </span>
              )}
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={add}
        className={`w-full py-2 rounded-lg border border-dashed border-slate-300 text-sm text-slate-600 hover:bg-slate-50 ${pressable} ${focusRing} dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800`}
      >
        + Ölçü ekle
      </button>
    </div>
  );
}
