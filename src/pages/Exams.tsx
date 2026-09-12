import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useExams } from '../hooks/useExams';
import { deleteExam } from '../lib/db';
import { inputBase, focusRing, pressable } from '../lib/ui';
import { daysAgo, dateKey, startOfDay } from '../lib/time';
import ExamFormModal from '../components/exams/ExamFormModal';
import ExamSummary from '../components/exams/ExamSummary';
import ExamTable from '../components/exams/ExamTable';
import NetTrendChart, { type TrendMetric } from '../components/exams/NetTrendChart';
import PlaceBreakdown from '../components/exams/PlaceBreakdown';
import Segmented from '../components/exams/Segmented';
import { CARD, CHIP, PRIMARY_BTN } from '../components/exams/examUi';
import {
  PLACE_COLOR,
  hasResults,
  matchesPlaces,
  presentPlaces,
  sortChronological,
  summarize,
} from '../lib/exams';
import {
  EXAM_KIND_LABEL,
  EXAM_PLACES,
  EXAM_PLACE_LABEL,
  type Exam,
  type ExamKind,
  type ExamPlace,
} from '../types';

type RangeMode = '30' | '90' | 'all' | 'custom';

// TYT/AYT tercihi sayfalar arası gezinmede korunur (İstatistik sayfasındaki
// "özel dersi gizle" tercihi gibi).
const KIND_KEY = 'exams:kind';

function readKind(): ExamKind {
  try {
    return localStorage.getItem(KIND_KEY) === 'ayt' ? 'ayt' : 'tyt';
  } catch {
    return 'tyt';
  }
}

export default function Exams() {
  const { user } = useAuth();
  const { exams, loading } = useExams();

  const [kind, setKind] = useState<ExamKind>(readKind);
  const [places, setPlaces] = useState<ExamPlace[]>([]);
  const [rangeMode, setRangeMode] = useState<RangeMode>('all');
  const [customFrom, setCustomFrom] = useState(() => dateKey(daysAgo(89)));
  const [customTo, setCustomTo] = useState(() => dateKey(new Date()));
  const [seriesId, setSeriesId] = useState('total');
  const [metric, setMetric] = useState<TrendMetric>('net');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Exam | null>(null);

  const changeKind = (next: ExamKind) => {
    setKind(next);
    // Yaprak kimlikleri türe özel; seçili seri ve seçili deneme geçersiz kalır.
    setSeriesId('total');
    setSelectedId(null);
    try {
      localStorage.setItem(KIND_KEY, next);
    } catch {
      /* depolama yoksa sessiz geç */
    }
  };

  const togglePlace = (place: ExamPlace) => {
    setSelectedId(null);
    setPlaces((prev) =>
      prev.includes(place) ? prev.filter((p) => p !== place) : [...prev, place],
    );
  };

  const { fromDate, toDate, invalidCustom } = useMemo(() => {
    if (rangeMode === 'all') {
      return { fromDate: null, toDate: null, invalidCustom: false };
    }
    if (rangeMode === 'custom') {
      const f = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
      const t = customTo ? new Date(`${customTo}T23:59:59`) : null;
      if (!f || !t || isNaN(f.getTime()) || isNaN(t.getTime()) || f.getTime() > t.getTime()) {
        return { fromDate: startOfDay(new Date()), toDate: new Date(), invalidCustom: true };
      }
      return { fromDate: f, toDate: t, invalidCustom: false };
    }
    const days = rangeMode === '90' ? 90 : 30;
    return { fromDate: daysAgo(days - 1), toDate: new Date(), invalidCustom: false };
  }, [rangeMode, customFrom, customTo]);

  // Kronolojik (eskiden yeniye): grafik ve istatistikler bu sırayı bekler.
  const filtered = useMemo(() => {
    const list = exams.filter((e) => {
      if (e.kind !== kind) return false;
      if (!matchesPlaces(e, places)) return false;
      if (fromDate && toDate) {
        const t = e.takenAt.toDate().getTime();
        if (t < fromDate.getTime() || t > toDate.getTime()) return false;
      }
      return true;
    });
    return sortChronological(list);
  }, [exams, kind, places, fromDate, toDate]);

  const descending = useMemo(() => [...filtered].reverse(), [filtered]);
  // Sonucu girilmemiş deneme tabloda görünür ama nete, grafiğe ve kırılıma girmez.
  const graded = useMemo(() => filtered.filter(hasResults), [filtered]);
  const summary = useMemo(() => summarize(graded), [graded]);
  const rankAvailable = graded.some((e) => e.rank != null);
  const shownPlaces = useMemo(() => presentPlaces(graded), [graded]);
  const kindTotal = useMemo(() => exams.filter((e) => e.kind === kind).length, [exams, kind]);

  // Sıralama metriğinde kalıp veri kaybolursa nete geri dön.
  useEffect(() => {
    if (!rankAvailable && metric === 'rank') setMetric('net');
  }, [rankAvailable, metric]);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (exam: Exam) => {
    setEditing(exam);
    setFormOpen(true);
  };

  const onDelete = async (exam: Exam) => {
    if (!user) return;
    const label = exam.name
      ? `"${exam.name}"`
      : exam.takenAt.toDate().toLocaleDateString('tr-TR');
    if (!confirm(`${label} denemesini sil?`)) return;
    if (selectedId === exam.id) setSelectedId(null);
    await deleteExam(user.uid, exam.id);
  };

  const clearFilters = () => {
    setPlaces([]);
    setRangeMode('all');
  };

  const hasFilters = places.length > 0 || rangeMode !== 'all';

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold dark:text-slate-100">Deneme Takibi</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Ders ders net ve sıralama. Yeni denemeler YKS27 istatistiğine de yansır.
          </p>
        </div>
        <button type="button" onClick={openNew} className={PRIMARY_BTN}>
          + Deneme Ekle
        </button>
      </div>

      <div className="space-y-3 mb-6">
        <div className="grid gap-2 sm:gap-3 sm:grid-cols-2">
          <Segmented
            value={kind}
            onChange={changeKind}
            ariaLabel="Deneme türü"
            size="md"
            options={[
              { value: 'tyt', label: EXAM_KIND_LABEL.tyt },
              { value: 'ayt', label: EXAM_KIND_LABEL.ayt },
            ]}
          />
          <Segmented
            value={rangeMode}
            onChange={setRangeMode}
            ariaLabel="Tarih aralığı"
            size="md"
            options={[
              { value: 'all', label: 'Tümü' },
              { value: '30', label: '30 gün' },
              { value: '90', label: '90 gün' },
              { value: 'custom', label: 'Özel' },
            ]}
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-500 dark:text-slate-400">Nerede:</span>
          <button
            type="button"
            onClick={() => {
              setPlaces([]);
              setSelectedId(null);
            }}
            aria-pressed={places.length === 0}
            className={
              places.length === 0
                ? `${CHIP} border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300 dark:border-brand-500`
                : CHIP
            }
          >
            Tümü
          </button>
          {EXAM_PLACES.map((p) => {
            const active = places.includes(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => togglePlace(p)}
                aria-pressed={active}
                className={CHIP}
                style={
                  active
                    ? {
                        borderColor: PLACE_COLOR[p],
                        backgroundColor: `${PLACE_COLOR[p]}1f`,
                        color: PLACE_COLOR[p],
                      }
                    : undefined
                }
              >
                {EXAM_PLACE_LABEL[p]}
              </button>
            );
          })}
        </div>

        {rangeMode === 'custom' && (
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <span className="shrink-0 w-12">Baş.</span>
              <input
                type="date"
                value={customFrom}
                max={customTo || undefined}
                onChange={(e) => setCustomFrom(e.target.value)}
                className={`${inputBase} flex-1`}
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <span className="shrink-0 w-12">Bitiş</span>
              <input
                type="date"
                value={customTo}
                min={customFrom || undefined}
                onChange={(e) => setCustomTo(e.target.value)}
                className={`${inputBase} flex-1`}
              />
            </label>
            {invalidCustom && (
              <p className="sm:col-span-2 text-xs text-amber-600 dark:text-amber-400">
                Geçerli bir aralık seç (başlangıç bitişten önce olmalı).
              </p>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Yükleniyor">
          <div className="h-32 rounded-2xl bg-slate-200/60 animate-pulse dark:bg-slate-800" />
          <div className="h-80 rounded-2xl bg-slate-200/60 animate-pulse dark:bg-slate-800" />
        </div>
      ) : exams.length === 0 ? (
        <div className={`${CARD} border-dashed p-8 text-center`}>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Henüz deneme kaydın yok. İlk denemeni ekleyince net gelişimin burada birikmeye
            başlar.
          </p>
          <button type="button" onClick={openNew} className={`${PRIMARY_BTN} mt-4`}>
            İlk denemeni ekle
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className={`${CARD} border-dashed p-8 text-center`}>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {kindTotal === 0
              ? `Hiç ${EXAM_KIND_LABEL[kind]} denemesi yok.`
              : 'Seçili filtrelerle deneme bulunamadı.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className={`mt-3 text-sm font-medium text-brand-600 hover:text-brand-700 rounded px-2 py-1 ${pressable} ${focusRing} dark:text-brand-300`}
            >
              Filtreleri temizle
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {graded.length > 0 && <ExamSummary summary={summary} kind={kind} />}

          {graded.length > 0 && (
          <NetTrendChart
            exams={graded}
            kind={kind}
            seriesId={seriesId}
            onSeriesChange={setSeriesId}
            metric={metric}
            onMetricChange={setMetric}
            rankAvailable={rankAvailable}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId((prev) => (prev === id ? null : id))}
          />
          )}

          <ExamTable
            exams={descending}
            kind={kind}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId((prev) => (prev === id ? null : id))}
            onEdit={openEdit}
            onDelete={onDelete}
          />

          {graded.length > 0 && (
            <PlaceBreakdown exams={graded} kind={kind} places={shownPlaces} />
          )}
        </div>
      )}

      <ExamFormModal
        open={formOpen}
        editing={editing}
        defaultKind={kind}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
      />
    </div>
  );
}
