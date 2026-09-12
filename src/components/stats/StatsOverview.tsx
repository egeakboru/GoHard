import { useEffect, useMemo, useState } from 'react';
import { useStatsSessions } from '../../hooks/useStatsSessions';
import { useStatsSettings } from '../../hooks/useStatsSettings';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useSubjects } from '../../hooks/useSubjects';
import { useSources } from '../../hooks/useSources';
import { useTutors } from '../../hooks/useTutors';
import MultiSubjectSelect from '../MultiSubjectSelect';
import MultiSourceSelect from '../MultiSourceSelect';
import DrilldownPanel from './DrilldownPanel';
import RecordsCard from './RecordsCard';
import SummaryStrip from './SummaryStrip';
import SubjectBreakdown from './SubjectBreakdown';
import TimeFocusDetails from './TimeFocusDetails';
import QuestionsFocusDetails from './QuestionsFocusDetails';
import MetricToggle, { type BreakdownMetric } from './MetricToggle';
import {
  aggregate,
  computeStreaks,
  dailyBucketsBetween,
  excludeLectures,
  hourlyBuckets,
  type DailyBucket,
  type HourlyBucket,
} from '../../lib/stats';
import { daysAgo, dateKey, startOfDay } from '../../lib/time';
import { addDays, startOfWeek } from '../../lib/calendar';
import { formatHours } from '../../lib/time';
import { buildSubjectColorMap, FALLBACK_COLOR, stripedFill } from '../../lib/colors';
import { EXAM_SUBJECT_ID } from '../../lib/exams';
import { inputBase, pressable, focusRing } from '../../lib/ui';
import {
  LECTURE_BUCKETS,
  LECTURE_BUCKET_LABEL,
  LECTURE_PLACE_LABEL,
  lectureBucketOf,
  type LectureBucket,
  type Subject,
} from '../../types';

type RangeMode = 'week' | '30' | 'custom';

type FocusKind = 'daily' | 'questions' | 'hourly' | null;

// Ders dinlemenin istatistikten çıkarılan yerleri; sayfalar arası gezinmede ve
// yenilemede korunur. Eski tek anahtarlı tercih ("hepsini dahil etme") okunur.
const HIDDEN_LECTURES_KEY = 'stats:hiddenLectures';
const LEGACY_HIDE_PRIVATE_KEY = 'stats:hidePrivate';

function readHiddenLectures(): LectureBucket[] {
  try {
    const raw = localStorage.getItem(HIDDEN_LECTURES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) return LECTURE_BUCKETS.filter((b) => parsed.includes(b));
    }
    return localStorage.getItem(LEGACY_HIDE_PRIVATE_KEY) === '1' ? [...LECTURE_BUCKETS] : [];
  } catch {
    return [];
  }
}

// YKS27 sayfasında oturum panelinin altında duran istatistik bölümü.
export default function StatsOverview() {
  const { sessions, loading } = useStatsSessions();
  const { settings } = useStatsSettings();
  const { subjects: realSubjects } = useSubjects();
  const { sources } = useSources();
  const { tutors } = useTutors();

  // Denemeler grafiklerde tek bir "Deneme" dilimi: ders listesine sanal ders olarak eklenir.
  const subjects = useMemo<Subject[]>(
    () => [...realSubjects, { id: EXAM_SUBJECT_ID, name: 'Deneme', color: settings.examColor }],
    [realSubjects, settings.examColor],
  );

  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [sourceIds, setSourceIds] = useState<string[]>([]);
  const [hiddenLectures, setHiddenLectures] = useState<LectureBucket[]>(readHiddenLectures);
  const [rangeMode, setRangeMode] = useState<RangeMode>('week');
  const [customFrom, setCustomFrom] = useState<string>(() => dateKey(startOfWeek(new Date())));
  const [customTo, setCustomTo] = useState<string>(() => dateKey(new Date()));

  // Drilldown ve odak modu state
  const [focus, setFocus] = useState<FocusKind>(null);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [selectedHour, setSelectedHour] = useState<number | null>(null);

  // Odak modu değişince açık drilldown'lar kapanır — eski moddan kalan seçim
  // yeni görünümde bağlamsız kalıyordu.
  const changeFocus = (next: FocusKind) => {
    setSelectedDayKey(null);
    setSelectedHour(null);
    setFocus(next);
  };

  // Efektif aralık: from/to (Date) ve gün sayısı
  const { fromDate, toDate, days, invalidCustom } = useMemo(() => {
    if (rangeMode === 'custom') {
      const f = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
      const t = customTo ? new Date(`${customTo}T23:59:59`) : null;
      if (!f || !t || isNaN(f.getTime()) || isNaN(t.getTime()) || f.getTime() > t.getTime()) {
        // Geçersiz aralık → bugünkü tek gün
        const today = startOfDay(new Date());
        return { fromDate: today, toDate: new Date(), days: 1, invalidCustom: true };
      }
      const dayCount =
        Math.round((startOfDay(t).getTime() - startOfDay(f).getTime()) / 86_400_000) + 1;
      return { fromDate: f, toDate: t, days: dayCount, invalidCustom: false };
    }
    if (rangeMode === 'week') {
      // Takvim haftası: Pazartesi 00:00 → Pazar 23:59. Henüz gelmemiş günler
      // grafikte boş sütun olarak durur, sayımlara ve ortalamalara girmez.
      const monday = startOfWeek(new Date());
      const sundayEnd = new Date(addDays(monday, 7).getTime() - 1);
      return { fromDate: monday, toDate: sundayEnd, days: 7, invalidCustom: false };
    }
    return {
      fromDate: daysAgo(29),
      toDate: new Date(),
      days: 30,
      invalidCustom: false,
    };
  }, [rangeMode, customFrom, customTo]);

  // Yalnızca kaydı olan ders dinleme yerleri için göster/gizle sunulur.
  const presentLectures = useMemo(() => {
    const found = new Set<LectureBucket>();
    for (const s of sessions) {
      const bucket = lectureBucketOf(s);
      if (bucket) found.add(bucket);
    }
    return LECTURE_BUCKETS.filter((b) => found.has(b));
  }, [sessions]);

  const saveHiddenLectures = (next: LectureBucket[]) => {
    setHiddenLectures(next);
    setSelectedDayKey(null);
    setSelectedHour(null);
    try {
      localStorage.setItem(HIDDEN_LECTURES_KEY, JSON.stringify(next));
    } catch {
      /* depolama yoksa sessiz geç */
    }
  };

  const toggleLecture = (bucket: LectureBucket) =>
    saveHiddenLectures(
      hiddenLectures.includes(bucket)
        ? hiddenLectures.filter((b) => b !== bucket)
        : [...hiddenLectures, bucket],
    );

  // Kaydı olmayan bir yerin gizli kalması "filtre açık" sayılmasın.
  const lectureFilterActive = hiddenLectures.some((b) => presentLectures.includes(b));

  const filtered = useMemo(() => {
    const subjSet = subjectIds.length > 0 ? new Set(subjectIds) : null;
    const srcSet = sourceIds.length > 0 ? new Set(sourceIds) : null;
    return excludeLectures(sessions, hiddenLectures).filter((s) => {
      if (subjSet && !subjSet.has(s.subjectId)) return false;
      if (srcSet && (!s.sourceId || !srcSet.has(s.sourceId))) return false;
      return true;
    });
  }, [sessions, subjectIds, sourceIds, hiddenLectures]);

  const rangeFiltered = useMemo(() => {
    const fromTs = fromDate.getTime();
    const toTs = toDate.getTime();
    return filtered.filter((s) => {
      const t = s.startedAt.toDate().getTime();
      return t >= fromTs && t <= toTs;
    });
  }, [filtered, fromDate, toDate]);

  const agg = useMemo(() => aggregate(rangeFiltered), [rangeFiltered]);
  // Seri ders/kaynak/aralık filtrelerinden bağımsız: tüm oturumlar üzerinden.
  // Tek istisna gizlenen ders dinleme: yalnızca o yapılan gün seriyi sürdürmemeli.
  const streaks = useMemo(
    () => computeStreaks(excludeLectures(sessions, hiddenLectures)),
    [sessions, hiddenLectures],
  );
  const buckets = useMemo(
    () => dailyBucketsBetween(rangeFiltered, fromDate, toDate),
    [rangeFiltered, fromDate, toDate],
  );
  // Bugünden sonraki günler (haftanın kalanı) detay sayımlarına girmez: "Aktif gün 3/3".
  const todayMs = startOfDay(new Date()).getTime();
  const pastBuckets = useMemo(
    () => buckets.filter((b) => b.date.getTime() <= todayMs),
    [buckets, todayMs],
  );
  const hours = useMemo(() => hourlyBuckets(rangeFiltered), [rangeFiltered]);

  // --- Günlük grafik sayfalama (mobil) ---
  // Mobilde gün sayısı arttıkça barlar sıkışıyor; telefon ekran-süresi uygulamaları
  // gibi 7 günlük pencere gösterip ‹ › ile geziyoruz. Masaüstünde hepsi tek seferde.
  const isNarrow = useMediaQuery('(max-width: 639px)');
  const DAY_PAGE = 7;
  const paging = isNarrow && days > DAY_PAGE;
  const pageCount = paging ? Math.ceil(days / DAY_PAGE) : 1;
  const [dayPage, setDayPage] = useState(0); // 0 = en güncel pencere
  useEffect(() => {
    setDayPage(0);
  }, [days, isNarrow]);
  const safePage = Math.min(dayPage, pageCount - 1);
  const winEnd = paging ? buckets.length - safePage * DAY_PAGE : buckets.length;
  const winStart = paging ? Math.max(0, winEnd - DAY_PAGE) : 0;
  const visibleBuckets = useMemo(
    () => buckets.slice(winStart, winEnd),
    [buckets, winStart, winEnd],
  );
  // Ortalama yalnızca geçen günlere bölünür; haftanın gelmemiş günleri onu düşürmesin.
  const visDays = visibleBuckets.filter((b) => b.date.getTime() <= todayMs).length || 1;

  const dailyMaxSec = Math.max(1, ...visibleBuckets.map((b) => b.totalSec));
  const dailyAvgSec = visibleBuckets.reduce((s, b) => s + b.totalSec, 0) / visDays;
  const dailyMaxQuestions = Math.max(1, ...visibleBuckets.map((b) => b.questionCount));
  const dailyAvgQuestions =
    visibleBuckets.reduce((s, b) => s + b.questionCount, 0) / visDays;

  const canOlder = safePage < pageCount - 1;
  const canNewer = safePage > 0;
  const goOlder = () => {
    setSelectedDayKey(null);
    setDayPage((p) => Math.min(pageCount - 1, p + 1));
  };
  const goNewer = () => {
    setSelectedDayKey(null);
    setDayPage((p) => Math.max(0, p - 1));
  };
  const fmtSpan = (d: Date) =>
    d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
  const winLabel =
    paging && visibleBuckets.length > 0
      ? `${fmtSpan(visibleBuckets[0].date)} - ${fmtSpan(visibleBuckets[visibleBuckets.length - 1].date)}`
      : '';
  const dayPager = paging
    ? { label: winLabel, canOlder, canNewer, onOlder: goOlder, onNewer: goNewer }
    : undefined;

  const rangeTitle =
    rangeMode === 'week'
      ? 'bu hafta'
      : rangeMode === '30'
        ? 'son 30 gün'
        : `${days} günlük aralık`;
  const dailyTitle = paging ? 'Günlük çalışma süresi' : `Günlük çalışma, ${rangeTitle}`;
  const questionsTitle = paging ? 'Günlük çözülen soru' : `Günlük çözülen soru, ${rangeTitle}`;

  const colorMap = useMemo(() => buildSubjectColorMap(subjects), [subjects]);

  // Filtreli aralıkta görünen benzersiz ders ID'leri (legend için)
  const presentSubjectIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of rangeFiltered) ids.add(s.subjectId);
    // Subjects sırasına göre sırala
    return subjects.filter((s) => ids.has(s.id));
  }, [rangeFiltered, subjects]);

  // Stack render'ı için sıralı subjectId listesi (alt → üst)
  const stackOrder = useMemo(() => subjects.map((s) => s.id), [subjects]);

  // Seçili günün drilldown paneli: normal görünümde grafik grid'inin altında
  // tam genişlikte, odak modunda ilgili grafiğin hemen altında gösterilir.
  const selectedBucket = selectedDayKey
    ? buckets.find((x) => x.key === selectedDayKey) ?? null
    : null;
  const dayDrilldown = selectedBucket ? (
    <DrilldownPanel
      mode={{ kind: 'day', key: selectedBucket.key, date: selectedBucket.date }}
      sessions={rangeFiltered}
      subjects={subjects}
      sources={sources}
      tutors={tutors}
      onClose={() => setSelectedDayKey(null)}
    />
  ) : null;

  const fmtRange = (d: Date) =>
    d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

  return (
    <section aria-labelledby="istatistik-baslik">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h2 id="istatistik-baslik" className="text-xl font-bold dark:text-slate-100">
          İstatistik
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
          {fmtRange(fromDate)} – {fmtRange(toDate)} · {days} gün
        </p>
      </div>

      {/* Filtre çubuğu: md+ ekranlarda scroll'da NavBar'ın altına yapışır. */}
      <div
        className={`${rangeMode === 'custom' ? 'mb-3 md:mb-2' : 'mb-6 md:mb-4'} md:sticky md:top-[60px] md:z-[5] md:-mx-4 md:px-4 md:py-2 md:bg-slate-50/90 md:backdrop-blur-sm md:dark:bg-slate-900/90`}
      >
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
          <MultiSubjectSelect subjects={subjects} value={subjectIds} onChange={setSubjectIds} />
          <MultiSourceSelect
            sources={sources}
            value={sourceIds}
            onChange={setSourceIds}
            subjectIds={subjectIds}
          />
          <RangeSegment value={rangeMode} onChange={setRangeMode} className="col-span-2 lg:col-span-1" />
        </div>
        {presentLectures.length > 0 && (
          <LectureToggles
            present={presentLectures}
            hidden={hiddenLectures}
            onToggle={toggleLecture}
          />
        )}
      </div>

      {rangeMode === 'custom' && (
        <div className="grid sm:grid-cols-2 gap-3 mb-6">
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
          {invalidCustom ? (
            <p className="sm:col-span-2 text-xs text-amber-600 dark:text-amber-400">
              Geçerli bir aralık seç (başlangıç bitişten önce olmalı).
            </p>
          ) : (
            <p className="sm:col-span-2 text-xs text-slate-500 dark:text-slate-400">
              {days} günlük aralık
            </p>
          )}
        </div>
      )}
      {loading ? (
        // Yükleme iskeleti: özet şeridi + iki grafik kartı boyutunda pulse blokları.
        <div className="space-y-6" aria-busy="true" aria-label="Yükleniyor">
          <div className="h-32 rounded-2xl bg-slate-200/60 animate-pulse dark:bg-slate-800" />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-72 rounded-2xl bg-slate-200/60 animate-pulse dark:bg-slate-800" />
            <div className="h-72 rounded-2xl bg-slate-200/60 animate-pulse dark:bg-slate-800" />
          </div>
        </div>
      ) : (
        <>
          <div className="mb-6">
            <SummaryStrip agg={agg} streak={streaks} />
          </div>

          {/* Boş durum: aralıkta (filtreli) hiç kayıt yoksa yönlendirici mesaj */}
          {rangeFiltered.length === 0 && (
            <div className="mb-6 bg-white border border-dashed border-slate-300 rounded-2xl p-6 text-center dark:bg-slate-800 dark:border-slate-600">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {sessions.length === 0
                  ? 'Henüz hiç oturum kaydın yok. İlk çalışmanı tamamladığında istatistiklerin burada birikecek.'
                  : subjectIds.length > 0 || sourceIds.length > 0 || lectureFilterActive
                    ? 'Seçili filtrelerle bu aralıkta kayıt bulunamadı.'
                    : 'Bu aralıkta kayıt bulunamadı.'}
              </p>
              {(subjectIds.length > 0 || sourceIds.length > 0 || lectureFilterActive) && (
                <button
                  type="button"
                  onClick={() => {
                    setSubjectIds([]);
                    setSourceIds([]);
                    saveHiddenLectures([]);
                  }}
                  className={`mt-3 text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-300 dark:hover:text-brand-200 rounded px-2 py-1 ${focusRing}`}
                >
                  Filtreleri temizle
                </button>
              )}
            </div>
          )}

          {/* Ders bazlı süre dağılımı (oransal yatay barlar) */}
          {presentSubjectIds.length > 0 && (
            <div className="mb-6">
              <SubjectBreakdown subjects={presentSubjectIds} agg={agg} colorMap={colorMap} />
            </div>
          )}

          <div className="space-y-6">
            {/* Normal görünümde iki günlük grafik geniş ekranda yan yana. */}
            {focus !== 'hourly' && (
            <div className={focus === null ? 'grid gap-6 lg:grid-cols-2' : ''}>
              {(focus === null || focus === 'daily') && (
                <div>
                  <DailyChart
                    buckets={visibleBuckets}
                    maxSec={dailyMaxSec}
                    title={dailyTitle}
                    pager={dayPager}
                    colorMap={colorMap}
                    stackOrder={stackOrder}
                    presentSubjects={presentSubjectIds}
                    avgSec={dailyAvgSec}
                    selectedKey={selectedDayKey}
                    onBarClick={(k) => setSelectedDayKey((prev) => (prev === k ? null : k))}
                    tall={focus === 'daily'}
                    focused={focus === 'daily'}
                    onFocusToggle={() => changeFocus(focus === 'daily' ? null : 'daily')}
                  />
                  {focus === 'daily' && (
                    <TimeFocusDetails buckets={pastBuckets} sessions={rangeFiltered} />
                  )}
                  {focus === 'daily' && dayDrilldown}
                </div>
              )}

              {(focus === null || focus === 'questions') && (
                <div>
                  <DailyQuestionsChart
                    buckets={visibleBuckets}
                    maxCount={dailyMaxQuestions}
                    title={questionsTitle}
                    pager={dayPager}
                    colorMap={colorMap}
                    stackOrder={stackOrder}
                    presentSubjects={presentSubjectIds}
                    avgCount={dailyAvgQuestions}
                    selectedKey={selectedDayKey}
                    onBarClick={(k) => setSelectedDayKey((prev) => (prev === k ? null : k))}
                    tall={focus === 'questions'}
                    focused={focus === 'questions'}
                    onFocusToggle={() => changeFocus(focus === 'questions' ? null : 'questions')}
                  />
                  {focus === 'questions' && (
                    <QuestionsFocusDetails buckets={pastBuckets} agg={agg} />
                  )}
                  {focus === 'questions' && dayDrilldown}
                </div>
              )}
            </div>
            )}

            {focus === null && dayDrilldown}

            {(focus === null || focus === 'hourly') && (
              <div>
                <HourlyChart
                  buckets={hours}
                  placeColors={{ school: settings.schoolColor, course: settings.courseColor }}
                  colorMap={colorMap}
                  stackOrder={stackOrder}
                  presentSubjects={presentSubjectIds}
                  selectedHour={selectedHour}
                  onBarClick={(h) => setSelectedHour((prev) => (prev === h ? null : h))}
                  tall={focus === 'hourly'}
                  focused={focus === 'hourly'}
                  onFocusToggle={() => changeFocus(focus === 'hourly' ? null : 'hourly')}
                />
                {selectedHour !== null && (
                  <DrilldownPanel
                    mode={{ kind: 'hour', hour: selectedHour }}
                    sessions={rangeFiltered}
                    subjects={subjects}
                    sources={sources}
                    tutors={tutors}
                    onClose={() => setSelectedHour(null)}
                  />
                )}
              </div>
            )}
          </div>

          {focus === null && (
            <div className="mt-6">
              <RecordsCard sessions={sessions} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

// ---- Yardımcılar ----

// Aralık seçimi: kompakt segmented kontrol (eski üç büyük buton yerine).
const RANGE_OPTIONS: Array<{ mode: RangeMode; label: string }> = [
  { mode: 'week', label: 'Bu hafta' },
  { mode: '30', label: '30 gün' },
  { mode: 'custom', label: 'Özel' },
];

function RangeSegment({
  value,
  onChange,
  className,
}: {
  value: RangeMode;
  onChange: (mode: RangeMode) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Tarih aralığı"
      className={`flex rounded-lg border border-slate-300 bg-slate-100 p-1 gap-1 dark:border-slate-600 dark:bg-slate-800 ${className ?? ''}`}
    >
      {RANGE_OPTIONS.map((opt) => {
        const active = value === opt.mode;
        return (
          <button
            key={opt.mode}
            type="button"
            onClick={() => onChange(opt.mode)}
            aria-pressed={active}
            className={
              `flex-1 rounded-md px-2 py-1.5 text-sm font-medium ${pressable} ${focusRing} ` +
              (active
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white')
            }
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// Ders dinlemeyi yer yer istatistiklerin tamamından (grafikler, özet, seri)
// çıkaran süzgeç. Yalnızca kaydı olan yerler listelenir.
function LectureToggles({
  present,
  hidden,
  onToggle,
}: {
  present: LectureBucket[];
  hidden: LectureBucket[];
  onToggle: (bucket: LectureBucket) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
      <span className="inline-flex items-center gap-1.5 pr-1">
        <span
          aria-hidden
          title="Grafiklerde ders dinleme taralı gösterilir"
          className="inline-block h-3.5 w-3.5 rounded-sm ring-1 ring-inset ring-slate-300 dark:ring-slate-600"
          style={{ background: stripedFill(FALLBACK_COLOR) }}
        />
        Ders dinleme:
      </span>
      {present.map((bucket) => {
        const shown = !hidden.includes(bucket);
        return (
          <button
            key={bucket}
            type="button"
            onClick={() => onToggle(bucket)}
            aria-pressed={shown}
            title={shown ? 'İstatistiklerden çıkar' : 'İstatistiklere dahil et'}
            className={`inline-flex items-center rounded-full border px-2.5 py-1 font-medium ${pressable} ${focusRing} ${
              shown
                ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-500/50 dark:bg-brand-500/15 dark:text-brand-200'
                : 'border-slate-300 text-slate-500 line-through decoration-slate-400 dark:border-slate-600 dark:text-slate-400'
            }`}
          >
            {LECTURE_BUCKET_LABEL[bucket]}
          </button>
        );
      })}
    </div>
  );
}

function fmtH(sec: number): string {
  if (sec <= 0) return '';
  return formatHours(sec);
}

/**
 * Grafik y-ekseni için "güzel" bir maks değer ve tam saate (veya 15dk'lık parçaya)
 * düşen tik konumları üretir. Tikler saniye cinsinden döner.
 */
/**
 * Tamsayı sayım eksenleri (örn. soru adedi) için "güzel" maks ve tikler üretir.
 */
function niceIntegerTicks(maxCount: number): { niceMax: number; ticks: number[] } {
  const m = Math.max(1, Math.ceil(maxCount));
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
  let step = steps[steps.length - 1];
  for (const s of steps) {
    if (m <= s * 5) {
      step = s;
      break;
    }
  }
  const niceMax = Math.max(step, Math.ceil(m / step) * step);
  const ticks: number[] = [];
  for (let t = 0; t <= niceMax; t += step) ticks.push(t);
  return { niceMax, ticks };
}

function niceTicks(maxSec: number): { niceMaxSec: number; ticks: number[] } {
  const h = Math.max(0, maxSec) / 3600;
  // [maks saat, tik adımı (saat)]
  const presets: Array<[number, number]> = [
    [1, 0.25], // ≤ 1 sa  → her 15 dk
    [2, 1], // ≤ 2 sa  → 0, 1, 2 sa
    [3, 1],
    [4, 1],
    [6, 2],
    [8, 2],
    [12, 3],
    [16, 4],
    [24, 6],
  ];
  let chosen = presets[presets.length - 1];
  for (const p of presets) {
    if (h <= p[0]) {
      chosen = p;
      break;
    }
  }
  const [maxH, stepH] = chosen;
  const niceMaxSec = maxH * 3600;
  const ticks: number[] = [];
  for (let t = 0; t <= maxH + 1e-9; t += stepH) ticks.push(Math.round(t * 3600));
  return { niceMaxSec, ticks };
}

function FocusButton({
  focused,
  onClick,
}: {
  focused: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 active:scale-[0.97] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700/50 dark:hover:border-slate-600 transition-[transform,background-color,border-color] duration-150 ease-out-quart focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
      aria-label={focused ? 'Normal görünüme dön' : 'Detaylı bak'}
    >
      {focused ? '← Geri' : 'Detaylı bak'}
    </button>
  );
}

// Günlük grafiklerde 7 günlük pencere navigasyonu (mobil).
type DayPager = {
  label: string;
  canOlder: boolean;
  canNewer: boolean;
  onOlder: () => void;
  onNewer: () => void;
};

function ChartPager({ label, canOlder, canNewer, onOlder, onNewer }: DayPager) {
  const navBtn =
    'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 ' +
    'text-base leading-none text-slate-600 hover:bg-slate-100 ' +
    'disabled:opacity-40 disabled:pointer-events-none ' +
    `${pressable} ${focusRing} ` +
    'dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700';
  return (
    <div className="flex items-center justify-between gap-2 mb-4">
      <button type="button" onClick={onOlder} disabled={!canOlder} aria-label="Önceki günler" className={navBtn}>
        ‹
      </button>
      <span className="text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">{label}</span>
      <button type="button" onClick={onNewer} disabled={!canNewer} aria-label="Sonraki günler" className={navBtn}>
        ›
      </button>
    </div>
  );
}

function SubjectLegend({
  subjects,
  colorMap,
  showPrivate,
  places,
}: {
  subjects: Subject[];
  colorMap: Record<string, string>;
  showPrivate?: boolean; // aralıkta ders dinleme varsa "taralı = ders dinleme" açıklaması
  places?: { label: string; color: string }[]; // saat grafiğinde okul/dershane dilimleri
}) {
  if (subjects.length === 0 && !places?.length) return null;
  return (
    <div className="flex items-center gap-x-4 gap-y-2 flex-wrap text-xs text-slate-600 dark:text-slate-300">
      {subjects.map((s) => (
        <span key={s.id} className="flex items-center gap-1.5">
          <span
            className="inline-block w-3 h-3 rounded-sm"
            style={{ backgroundColor: colorMap[s.id] || FALLBACK_COLOR }}
          />
          {s.name}
        </span>
      ))}
      {showPrivate && (
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block w-3 h-3 rounded-sm ring-1 ring-inset ring-slate-300 dark:ring-slate-600"
            style={{ background: stripedFill(FALLBACK_COLOR) }}
          />
          Ders dinleme
        </span>
      )}
      {places?.map((p) => (
        <span key={p.label} className="flex items-center gap-1.5">
          <span
            className="inline-block w-3 h-3 rounded-sm ring-1 ring-inset ring-slate-300 dark:ring-slate-600"
            style={{ background: stripedFill(p.color) }}
          />
          {p.label}
        </span>
      ))}
    </div>
  );
}

// ---- Yığın (stack) parçaları ----

// Bir çubuğun tek bir dilimi. Özel derse düşen pay, aynı ders renginde ama
// taralı ayrı bir dilim olarak çizilir → çubuğun neresi özel ders, gözle belli.
interface StackSeg {
  key: string;
  color: string;
  value: number;
  striped: boolean;
}

/**
 * Ders sırasına göre (alt → üst) dilimleri üretir; her dersin özel ders payını
 * normal payından ayırır. `eps` altındaki paylar çizilmez (kesirli gürültü).
 */
function buildStack(
  stackOrder: string[],
  totalOf: (sid: string) => number,
  privateOf: (sid: string) => number,
  colorMap: Record<string, string>,
  eps: number,
): StackSeg[] {
  const segs: StackSeg[] = [];
  for (const sid of stackOrder) {
    const total = totalOf(sid);
    if (total < eps) continue;
    const color = colorMap[sid] || FALLBACK_COLOR;
    const priv = Math.min(privateOf(sid), total);
    const normal = total - priv;
    if (normal >= eps) segs.push({ key: sid, color, value: normal, striped: false });
    if (priv >= eps) segs.push({ key: `${sid}:private`, color, value: priv, striped: true });
  }
  return segs;
}

// Dilimleri çizer. Kap `flex-col-reverse` olduğu için DOM sırası alttan üste;
// son dilim en üstte olduğundan üst köşeleri o yuvarlar.
function StackBars({
  segs,
  niceMax,
  animated,
}: {
  segs: StackSeg[];
  niceMax: number;
  animated?: boolean;
}) {
  return (
    <>
      {segs.map((seg, i) => (
        <div
          key={seg.key}
          className={`w-full ${animated ? 'transition-all' : ''} ${
            i === segs.length - 1 ? 'rounded-t' : ''
          }`}
          style={{
            background: seg.striped ? stripedFill(seg.color) : seg.color,
            height: `${Math.max((seg.value / niceMax) * 100, 1.2)}%`,
          }}
        />
      ))}
    </>
  );
}

// ---- Günlük (ders bazlı stacked) bar chart ----

function DailyChart({
  buckets,
  maxSec,
  title,
  pager,
  colorMap,
  stackOrder,
  presentSubjects,
  avgSec,
  selectedKey,
  onBarClick,
  tall,
  focused,
  onFocusToggle,
}: {
  buckets: DailyBucket[];
  maxSec: number;
  title: string;
  pager?: DayPager;
  colorMap: Record<string, string>;
  stackOrder: string[];
  presentSubjects: Subject[];
  avgSec: number;
  selectedKey?: string | null;
  onBarClick?: (key: string) => void;
  tall?: boolean;
  focused?: boolean;
  onFocusToggle?: () => void;
}) {
  const { niceMaxSec, ticks } = niceTicks(maxSec);
  const avgPct = niceMaxSec > 0 ? (avgSec / niceMaxSec) * 100 : 0;
  const todayMs = startOfDay(new Date()).getTime();
  const fmtDayLabel = (d: Date) =>
    d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });

  // X ekseni etiketi sıklığı: en fazla ~8 etiket (2 sütunlu dar grafikte sıkışmasın)
  const labelEvery = Math.max(1, Math.ceil(buckets.length / 8));
  const yLines = ticks.map((sec) => ({
    pct: sec / niceMaxSec,
    sec,
  }));
  const hasPrivate = buckets.some((b) => b.privateSec > 0);

  return (
    <section className="bg-white border border-slate-200 rounded-2xl px-4 sm:px-6 pt-5 sm:pt-6 pb-4 sm:pb-6 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-start justify-between mb-6 flex-wrap gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h2>
          {avgSec > 0 && (
            <p className="text-xs text-slate-500 mt-0.5 dark:text-slate-400">
              Ortalama: {formatHours(avgSec)} / gün
            </p>
          )}
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <SubjectLegend subjects={presentSubjects} colorMap={colorMap} showPrivate={hasPrivate} />
          {onFocusToggle && <FocusButton focused={!!focused} onClick={onFocusToggle} />}
        </div>
      </div>

      {pager && <ChartPager {...pager} />}

      <div className="flex gap-2">
        <div className={`relative ${tall ? 'h-[60vh]' : 'h-56'} w-12 shrink-0`}>
          {yLines.map((y) =>
            y.sec === 0 ? null : (
              <span
                key={y.sec}
                className="absolute right-1 text-[10px] text-slate-400 -translate-y-1/2 tabular-nums dark:text-slate-500"
                style={{ bottom: `${y.pct * 100}%` }}
              >
                {fmtH(y.sec)}
              </span>
            ),
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className={`relative ${tall ? 'h-[60vh]' : 'h-56'}`}>
            {yLines.map((y) => (
              <div
                key={y.sec}
                className="absolute left-0 right-0 border-t border-slate-100 dark:border-slate-700"
                style={{ bottom: `${y.pct * 100}%` }}
              />
            ))}

            <div className="absolute inset-0 flex items-end gap-1">
              {buckets.map((b) => {
                const totalPct = (b.totalSec / niceMaxSec) * 100;
                const titleParts: string[] = [
                  b.date.toLocaleDateString('tr-TR', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                  }),
                ];
                if (b.totalSec === 0) titleParts.push('-');
                else {
                  for (const sid of stackOrder) {
                    const sec = b.bySubject[sid] || 0;
                    if (sec > 0) {
                      const subj = presentSubjects.find((x) => x.id === sid);
                      const priv = b.privateBySubject[sid] || 0;
                      titleParts.push(
                        priv > 0
                          ? `${subj?.name ?? '-'}: ${fmtH(sec)} (ders dinleme ${fmtH(priv)})`
                          : `${subj?.name ?? '-'}: ${fmtH(sec)}`,
                      );
                    }
                  }
                }
                const isSelected = selectedKey === b.key;
                return (
                  <div
                    key={b.key}
                    role={onBarClick ? 'button' : undefined}
                    tabIndex={onBarClick ? 0 : undefined}
                    aria-label={onBarClick ? titleParts.join(' · ') : undefined}
                    aria-pressed={onBarClick ? isSelected : undefined}
                    onClick={onBarClick ? () => onBarClick(b.key) : undefined}
                    onKeyDown={onBarClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onBarClick(b.key); } } : undefined}
                    className={`flex-1 h-full flex flex-col-reverse relative group rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${onBarClick ? 'cursor-pointer' : ''} ${isSelected ? 'ring-2 ring-brand-400 ring-offset-1 dark:ring-offset-slate-800' : ''}`}
                    title={titleParts.join(' · ')}
                  >
                    {b.totalSec === 0 ? (
                      b.date.getTime() > todayMs ? null : (
                        <div
                          className="w-full rounded-t bg-slate-100 dark:bg-slate-700"
                          style={{ height: '4px' }}
                        />
                      )
                    ) : (
                      <StackBars
                        segs={buildStack(
                          stackOrder,
                          (sid) => b.bySubject[sid] || 0,
                          (sid) => b.privateBySubject[sid] || 0,
                          colorMap,
                          1,
                        )}
                        niceMax={niceMaxSec}
                        animated
                      />
                    )}
                    {b.totalSec > 0 && (
                      <span
                        className={`absolute left-1/2 -translate-x-1/2 text-[10px] font-medium text-slate-700 transition pointer-events-none whitespace-nowrap dark:text-slate-200 ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                        style={{ bottom: `calc(${Math.min(Math.max(totalPct, 2), 94)}% + 4px)` }}
                      >
                        {fmtH(b.totalSec)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {avgSec > 0 && avgPct <= 100 && (
              <div
                className="absolute left-0 right-0 border-t border-dashed border-slate-400 pointer-events-none dark:border-slate-500"
                style={{ bottom: `${avgPct}%` }}
                aria-label={`Ortalama: ${formatHours(avgSec)} / gün`}
              >
                <span className="absolute right-0 -top-3.5 text-[9px] text-slate-400 dark:text-slate-500">
                  ort.
                </span>
              </div>
            )}
          </div>

          <div className="flex gap-1 mt-2">
            {buckets.map((b, i) => (
              <div key={b.key} className="flex-1 text-center">
                {i % labelEvery === 0 || i === buckets.length - 1 ? (
                  <span
                    className={`text-[10px] ${
                      b.date.getTime() > todayMs
                        ? 'text-slate-300 dark:text-slate-600'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {fmtDayLabel(b.date)}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- Günlük çözülen soru (ders bazlı stacked) bar chart ----

function DailyQuestionsChart({
  buckets,
  maxCount,
  title,
  pager,
  colorMap,
  stackOrder,
  presentSubjects,
  avgCount,
  selectedKey,
  onBarClick,
  tall,
  focused,
  onFocusToggle,
}: {
  buckets: DailyBucket[];
  maxCount: number;
  title: string;
  pager?: DayPager;
  colorMap: Record<string, string>;
  stackOrder: string[];
  presentSubjects: Subject[];
  avgCount: number;
  selectedKey?: string | null;
  onBarClick?: (key: string) => void;
  tall?: boolean;
  focused?: boolean;
  onFocusToggle?: () => void;
}) {
  const { niceMax, ticks } = niceIntegerTicks(maxCount);
  const avgPct = niceMax > 0 ? (avgCount / niceMax) * 100 : 0;
  const todayMs = startOfDay(new Date()).getTime();
  const fmtDayLabel = (d: Date) =>
    d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
  // En fazla ~8 etiket (2 sütunlu dar grafikte sıkışmasın)
  const labelEvery = Math.max(1, Math.ceil(buckets.length / 8));
  const yLines = ticks.map((v) => ({ pct: v / niceMax, value: v }));
  const fmtAvg = (n: number) => {
    if (n <= 0) return '0 soru';
    const rounded = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
    return `${rounded} soru`;
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl px-4 sm:px-6 pt-5 sm:pt-6 pb-4 sm:pb-6 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-start justify-between mb-6 flex-wrap gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h2>
          {avgCount > 0 && (
            <p className="text-xs text-slate-500 mt-0.5 dark:text-slate-400">
              Ortalama: {fmtAvg(avgCount)} / gün
            </p>
          )}
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <SubjectLegend subjects={presentSubjects} colorMap={colorMap} />
          {onFocusToggle && <FocusButton focused={!!focused} onClick={onFocusToggle} />}
        </div>
      </div>

      {pager && <ChartPager {...pager} />}

      <div className="flex gap-2">
        <div className={`relative ${tall ? 'h-[60vh]' : 'h-56'} w-12 shrink-0`}>
          {yLines.map((y) =>
            y.value === 0 ? null : (
              <span
                key={y.value}
                className="absolute right-1 text-[10px] text-slate-400 -translate-y-1/2 tabular-nums dark:text-slate-500"
                style={{ bottom: `${y.pct * 100}%` }}
              >
                {y.value}
              </span>
            ),
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className={`relative ${tall ? 'h-[60vh]' : 'h-56'}`}>
            {yLines.map((y) => (
              <div
                key={y.value}
                className="absolute left-0 right-0 border-t border-slate-100 dark:border-slate-700"
                style={{ bottom: `${y.pct * 100}%` }}
              />
            ))}

            <div className="absolute inset-0 flex items-end gap-1">
              {buckets.map((b) => {
                const totalPct = (b.questionCount / niceMax) * 100;
                const titleParts: string[] = [
                  b.date.toLocaleDateString('tr-TR', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                  }),
                ];
                if (b.questionCount === 0) titleParts.push('-');
                else {
                  titleParts.push(`Toplam: ${b.questionCount} soru`);
                  if (b.correctCount > 0) {
                    titleParts.push(`${b.correctCount} doğru`);
                  }
                  for (const sid of stackOrder) {
                    const n = b.questionsBySubject[sid] || 0;
                    if (n > 0) {
                      const subj = presentSubjects.find((x) => x.id === sid);
                      titleParts.push(`${subj?.name ?? '-'}: ${n}`);
                    }
                  }
                }
                const isSelected = selectedKey === b.key;
                return (
                  <div
                    key={b.key}
                    role={onBarClick ? 'button' : undefined}
                    tabIndex={onBarClick ? 0 : undefined}
                    aria-label={onBarClick ? titleParts.join(' · ') : undefined}
                    aria-pressed={onBarClick ? isSelected : undefined}
                    onClick={onBarClick ? () => onBarClick(b.key) : undefined}
                    onKeyDown={onBarClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onBarClick(b.key); } } : undefined}
                    className={`flex-1 h-full flex flex-col-reverse relative group rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${onBarClick ? 'cursor-pointer' : ''} ${isSelected ? 'ring-2 ring-brand-400 ring-offset-1 dark:ring-offset-slate-800' : ''}`}
                    title={titleParts.join(' · ')}
                  >
                    {b.questionCount === 0 ? (
                      b.date.getTime() > todayMs ? null : (
                        <div
                          className="w-full rounded-t bg-slate-100 dark:bg-slate-700"
                          style={{ height: '4px' }}
                        />
                      )
                    ) : (
                      stackOrder.map((sid, i) => {
                        const n = b.questionsBySubject[sid] || 0;
                        if (n === 0) return null;
                        const pct = (n / niceMax) * 100;
                        const isTopMost = stackOrder
                          .slice(i + 1)
                          .every((later) => (b.questionsBySubject[later] || 0) === 0);
                        return (
                          <div
                            key={sid}
                            className={`w-full transition-all ${isTopMost ? 'rounded-t' : ''}`}
                            style={{
                              backgroundColor: colorMap[sid] || FALLBACK_COLOR,
                              height: `${Math.max(pct, 1.2)}%`,
                            }}
                          />
                        );
                      })
                    )}
                    {b.questionCount > 0 && (
                      <span
                        className={`absolute left-1/2 -translate-x-1/2 text-[10px] font-medium text-slate-700 transition pointer-events-none whitespace-nowrap dark:text-slate-200 ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                        style={{ bottom: `calc(${Math.min(Math.max(totalPct, 2), 94)}% + 4px)` }}
                      >
                        {b.questionCount}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {avgCount > 0 && avgPct <= 100 && (
              <div
                className="absolute left-0 right-0 border-t border-dashed border-slate-400 pointer-events-none dark:border-slate-500"
                style={{ bottom: `${avgPct}%` }}
                aria-label={`Ortalama: ${fmtAvg(avgCount)} / gün`}
              >
                <span className="absolute right-0 -top-3.5 text-[9px] text-slate-400 dark:text-slate-500">
                  ort.
                </span>
              </div>
            )}
          </div>

          <div className="flex gap-1 mt-2">
            {buckets.map((b, i) => (
              <div key={b.key} className="flex-1 text-center">
                {i % labelEvery === 0 || i === buckets.length - 1 ? (
                  <span
                    className={`text-[10px] ${
                      b.date.getTime() > todayMs
                        ? 'text-slate-300 dark:text-slate-600'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {fmtDayLabel(b.date)}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- Saat (0-23) bazlı çalışma yoğunluğu, ders bazlı stacked ----
// "Süre / Soru" geçişiyle aynı saat dağılımı iki metrikte de gösterilir.

// Kesirli soru payının görünür sayılması için eşik (tooltip/stub gürültüsünü önler).
const HOUR_Q_EPS = 0.05;

// Saat grafiğinde derse bölünmeden, Yönet'te seçilen renkte taralı gösterilen yerler.
const LESSON_PLACES = ['school', 'course'] as const;

function HourlyChart({
  buckets,
  placeColors,
  colorMap,
  stackOrder,
  presentSubjects,
  selectedHour,
  onBarClick,
  tall,
  focused,
  onFocusToggle,
}: {
  buckets: HourlyBucket[];
  placeColors: { school: string; course: string };
  colorMap: Record<string, string>;
  stackOrder: string[];
  presentSubjects: Subject[];
  selectedHour?: number | null;
  onBarClick?: (hour: number) => void;
  tall?: boolean;
  focused?: boolean;
  onFocusToggle?: () => void;
}) {
  const [metric, setMetric] = useState<BreakdownMetric>('time');
  const isTime = metric === 'time';

  const barValue = (b: HourlyBucket) => (isTime ? b.totalSec : b.questionCount);
  const stackValue = (b: HourlyBucket, sid: string) =>
    isTime ? b.bySubject[sid] || 0 : b.questionsBySubject[sid] || 0;
  // Özel derste soru sayılmaz; taralı ayrım yalnızca süre metriğinde anlamlı.
  const privateValue = (b: HourlyBucket, sid: string) =>
    isTime ? b.privateBySubject[sid] || 0 : 0;
  const hasPrivate = isTime && buckets.some((b) => b.privateSec > 0);
  const placeValue = (b: HourlyBucket, key: (typeof LESSON_PLACES)[number]) =>
    isTime ? b.placeSec[key] : 0;
  const legendPlaces = isTime
    ? LESSON_PLACES.filter((k) => buckets.some((b) => b.placeSec[k] >= 1)).map((k) => ({
        label: LECTURE_PLACE_LABEL[k],
        color: placeColors[k],
      }))
    : [];
  // Okul/dershane dersleri saat grafiğinde derse bölünmez; lejantta yalnızca burada görünen dersler.
  const legendSubjects = presentSubjects.filter((s) =>
    buckets.some((b) =>
      isTime ? (b.bySubject[s.id] || 0) >= 1 : (b.questionsBySubject[s.id] || 0) >= HOUR_Q_EPS,
    ),
  );

  const maxValue = Math.max(1, ...buckets.map(barValue));
  const timeAxis = niceTicks(maxValue);
  const intAxis = niceIntegerTicks(maxValue);
  const niceMax = isTime ? timeAxis.niceMaxSec : intAxis.niceMax;
  const ticks = isTime ? timeAxis.ticks : intAxis.ticks;
  const yLines = ticks.map((v) => ({ pct: v / niceMax, value: v }));

  // Kesirli soru sayısı biçimi: 10'dan küçükse 1 ondalık, değilse tam sayı.
  const fmtQ = (n: number) =>
    String(n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
  const fmtVal = (n: number) => (isTime ? fmtH(n) : fmtQ(n));

  return (
    <section className="bg-white border border-slate-200 rounded-2xl px-4 sm:px-6 pt-5 sm:pt-6 pb-4 sm:pb-6 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          {isTime ? 'Saate göre çalışma' : 'Saate göre çözülen soru'}
        </h2>
        <div className="flex items-center gap-3 flex-wrap">
          <MetricToggle value={metric} onChange={setMetric} />
          <SubjectLegend
            subjects={legendSubjects}
            colorMap={colorMap}
            showPrivate={hasPrivate}
            places={legendPlaces}
          />
          {onFocusToggle && <FocusButton focused={!!focused} onClick={onFocusToggle} />}
        </div>
      </div>
      <p className="text-xs text-slate-500 mb-6 dark:text-slate-400">
        {isTime
          ? 'Hangi saatlerde çalıştığını gösterir (oturumlar dakika dakika ilgili saatlere dağıtılır).'
          : 'Hangi saatlerde soru çözdüğünü gösterir (sorular, oturumun o saate düşen süresiyle orantılı paylaştırılır).'}
      </p>

      <div className="flex gap-2">
        <div className={`relative ${tall ? 'h-[60vh]' : 'h-48'} w-12 shrink-0`}>
          {yLines.map((y) =>
            y.value === 0 ? null : (
              <span
                key={y.value}
                className="absolute right-1 text-[10px] text-slate-400 -translate-y-1/2 tabular-nums dark:text-slate-500"
                style={{ bottom: `${y.pct * 100}%` }}
              >
                {isTime ? fmtH(y.value) : y.value}
              </span>
            ),
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className={`relative ${tall ? 'h-[60vh]' : 'h-48'}`}>
            {yLines.map((y) => (
              <div
                key={y.value}
                className="absolute left-0 right-0 border-t border-slate-100 dark:border-slate-700"
                style={{ bottom: `${y.pct * 100}%` }}
              />
            ))}
            <div className="absolute inset-0 flex items-end gap-[2px]">
              {buckets.map((b) => {
                const value = barValue(b);
                const empty = value < (isTime ? 1 : HOUR_Q_EPS);
                const titleParts: string[] = [`${String(b.hour).padStart(2, '0')}:00`];
                if (empty) titleParts.push('-');
                else {
                  if (!isTime) titleParts.push(`Toplam: ${fmtQ(value)} soru`);
                  for (const sid of stackOrder) {
                    const sv = stackValue(b, sid);
                    if (sv >= (isTime ? 1 : HOUR_Q_EPS)) {
                      const subj = presentSubjects.find((x) => x.id === sid);
                      const priv = privateValue(b, sid);
                      titleParts.push(
                        !isTime
                          ? `${subj?.name ?? '-'}: ${fmtQ(sv)}`
                          : priv >= 1
                            ? `${subj?.name ?? '-'}: ${fmtH(sv)} (ders dinleme ${fmtH(priv)})`
                            : `${subj?.name ?? '-'}: ${fmtH(sv)}`,
                      );
                    }
                  }
                  for (const k of LESSON_PLACES) {
                    const pv = placeValue(b, k);
                    if (pv >= 1) titleParts.push(`${LECTURE_PLACE_LABEL[k]}: ${fmtH(pv)}`);
                  }
                }
                const isSelected = selectedHour === b.hour;
                return (
                  <div
                    key={b.hour}
                    role={onBarClick ? 'button' : undefined}
                    tabIndex={onBarClick ? 0 : undefined}
                    aria-label={onBarClick ? titleParts.join(' · ') : undefined}
                    aria-pressed={onBarClick ? isSelected : undefined}
                    onClick={onBarClick ? () => onBarClick(b.hour) : undefined}
                    onKeyDown={onBarClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onBarClick(b.hour); } } : undefined}
                    className={`flex-1 h-full flex flex-col-reverse relative group rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${onBarClick ? 'cursor-pointer' : ''} ${isSelected ? 'ring-2 ring-brand-400 ring-offset-1 dark:ring-offset-slate-800' : ''}`}
                    title={titleParts.join(' · ')}
                  >
                    {empty ? (
                      <div
                        className="w-full rounded-t bg-slate-100 dark:bg-slate-700"
                        style={{ height: '4px' }}
                      />
                    ) : (
                      <StackBars
                        segs={[
                          ...buildStack(
                            stackOrder,
                            (sid) => stackValue(b, sid),
                            (sid) => privateValue(b, sid),
                            colorMap,
                            isTime ? 1 : HOUR_Q_EPS,
                          ),
                          ...LESSON_PLACES.filter((k) => placeValue(b, k) >= 1).map((k) => ({
                            key: `place:${k}`,
                            color: placeColors[k],
                            value: placeValue(b, k),
                            striped: true,
                          })),
                        ]}
                        niceMax={niceMax}
                      />
                    )}
                    {!empty && (
                      <span
                        className={`absolute left-1/2 -translate-x-1/2 text-[10px] font-medium text-slate-700 transition pointer-events-none whitespace-nowrap dark:text-slate-200 ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                        style={{
                          bottom: `calc(${Math.min(Math.max((value / niceMax) * 100, 2), 94)}% + 4px)`,
                        }}
                      >
                        {fmtVal(value)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {/* Saat etiketleri: mobilde her 3 saatte bir, sm+ hepsi */}
          <div className="flex gap-[2px] mt-2">
            {buckets.map((b) => (
              <div key={b.hour} className="flex-1 text-center">
                <span
                  className={`text-[9px] sm:text-[10px] text-slate-500 tabular-nums dark:text-slate-400 ${
                    b.hour % 3 === 0 ? '' : 'hidden sm:inline'
                  }`}
                >
                  {String(b.hour).padStart(2, '0')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
