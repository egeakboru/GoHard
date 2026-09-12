import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useActiveSession } from '../../hooks/useActiveSession';
import Segmented from '../exams/Segmented';
import { formatTimeOfDay } from '../../lib/calendar';
import { formatHHMMSS, formatHours } from '../../lib/time';
import { CARD, inputBase, pressable, focusRing, focusRingNeutral } from '../../lib/ui';
import { SESSION_TYPE_LABEL, isPrivateLesson, type SessionType } from '../../types';

const TYPES: { value: SessionType; desc: string }[] = [
  { value: 'question', desc: 'Soru sayısı ve doğru sayısı.' },
  { value: 'topic', desc: 'Sadece ders ve süre.' },
  { value: 'questionTopic', desc: 'Hem soru hem konu; ayrı kaynak.' },
  { value: 'mock', desc: 'TYT ya da AYT; doğru ve yanlışı sonra Deneme sayfasından girersin.' },
  { value: 'review', desc: 'Yanlışları gözden geçirme süresi.' },
  { value: 'private', desc: 'Dershane, okul ya da özel ders; grafiklerde taralı görünür.' },
];

type StartMode = 'now' | 'at';

// Kartın (slate-800) üstünde odak halkasının boşluğu kartın rengini almalı.
const ring = `${focusRing} dark:focus-visible:ring-offset-slate-800`;

const FIELD_LABEL = 'block text-xs font-medium text-slate-600 mb-1 dark:text-slate-300';
const HINT = 'mt-1 block text-xs text-slate-500 dark:text-slate-400';

const CHIP_TONE = {
  slate:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600',
  amber:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-900/60',
  emerald:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-900/60',
};
const DOT_TONE = { slate: 'bg-slate-400', amber: 'bg-amber-500', emerald: 'bg-emerald-500' };

function StatusChip({ tone, children }: { tone: keyof typeof CHIP_TONE; children: React.ReactNode }) {
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full border ${CHIP_TONE[tone]}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${DOT_TONE[tone]}`} />
      {children}
    </span>
  );
}

function parseClock(value: string): [number, number] | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  return match ? [Number(match[1]), Number(match[2])] : null;
}

/**
 * "HH:MM" saatini şimdiye en yakın güne yerleştirir: 00:10'da seçilen 23:50 dün,
 * 23:50'de seçilen 00:10 yarın demektir.
 */
function clockToDate(value: string, now: Date): Date | null {
  const hm = parseClock(value);
  if (!hm) return null;
  let best: Date | null = null;
  for (const offset of [-1, 0, 1]) {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    d.setHours(hm[0], hm[1], 0, 0);
    if (!best || Math.abs(d.getTime() - now.getTime()) < Math.abs(best.getTime() - now.getTime())) {
      best = d;
    }
  }
  return best;
}

/** "HH:MM" saatinin verilen andan sonraki ilk karşılığı (bitiş saati hep başlangıçtan sonradır). */
function clockAfter(value: string, after: Date): Date | null {
  const hm = parseClock(value);
  if (!hm) return null;
  const d = new Date(after);
  d.setHours(hm[0], hm[1], 0, 0);
  if (d.getTime() <= after.getTime()) d.setDate(d.getDate() + 1);
  return d;
}

function startHint(at: Date, now: Date): string {
  const diffSec = Math.round((at.getTime() - now.getTime()) / 1000);
  const clock = formatTimeOfDay(at);
  if (Math.abs(diffSec) < 60) return 'Sayaç hemen başlar.';
  return diffSec < 0
    ? `Sayaç ${clock} itibarıyla sayar (${formatHours(-diffSec)} önce).`
    : `Sayaç saat ${clock} olunca kendiliğinden başlar (${formatHours(diffSec)} sonra).`;
}

/**
 * YKS27 sayfasının üst paneli: boştayken tür seçilip oturum başlatılır, oturum
 * sürerken sayaç ve kontroller görünür. Geniş ekranda yatay dizilir ki altındaki
 * istatistik ilk bakışta görünür kalsın.
 *
 * Sayaç her saniye bu bileşeni yeniden çizer. useActiveSession bu yüzden burada
 * yaşar, sayfada değil: yoksa grafikler de her tikte yeniden çizilirdi.
 */
export default function SessionPanel() {
  const { active, elapsedSec, paused, pendingSec, ended, start, startNow, clear, pause, resume } =
    useActiveSession();
  const [picked, setPicked] = useState<SessionType>('question');
  // Başlangıç ve bitiş saati seçimi yalnızca ders dinlemede var.
  const [startMode, setStartMode] = useState<StartMode>('now');
  const [clock, setClock] = useState(() => formatTimeOfDay(new Date()));
  const [endClock, setEndClock] = useState('');
  const navigate = useNavigate();

  const onFinish = () => {
    if (!active) return;
    // Bitiş saati geçtiyse oturum o anda bitmiş sayılır.
    const endedAtMs = active.endsAt ? Math.min(Date.now(), active.endsAt) : Date.now();
    // Eğer hâlâ duraklatılmışsa önce devam ettir ki son aralık kapansın.
    let pauses = active.pauses ?? [];
    const last = pauses[pauses.length - 1];
    if (last && last.resumedAt === null) {
      pauses = [...pauses.slice(0, -1), { ...last, resumedAt: endedAtMs }];
    }
    const startedAtMs = active.startedAt;
    const pauseMs = pauses.reduce(
      (s, p) => s + Math.max(0, Math.min(p.resumedAt ?? endedAtMs, endedAtMs) - p.pausedAt),
      0,
    );
    const durationSec = Math.max(
      1,
      Math.floor((endedAtMs - startedAtMs - pauseMs) / 1000),
    );
    const type = active.type;
    clear();
    navigate('/session/finish', {
      state: { type, startedAtMs, endedAtMs, durationSec, pauses },
    });
  };

  const onCancel = () => {
    if (confirm('Aktif oturumu iptal et? Kayıt yapılmayacak.')) clear();
  };

  const cancelBtn = (
    <button
      type="button"
      onClick={onCancel}
      className={`text-slate-600 hover:bg-slate-100 px-6 py-3 rounded-xl ${pressable} ${focusRingNeutral} dark:text-slate-300 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800`}
    >
      İptal
    </button>
  );

  if (active) {
    const pending = pendingSec > 0;
    const pauseCount = active.pauses?.length ?? 0;
    const startClock = formatTimeOfDay(new Date(active.startedAt));
    const endLabel = active.endsAt ? formatTimeOfDay(new Date(active.endsAt)) : null;
    const info = [
      isPrivateLesson(active.type) ? `Başlangıç ${startClock}` : null,
      endLabel ? `Bitiş ${endLabel}` : null,
      pauseCount > 0 ? `Bu oturumda ${pauseCount} mola verildi.` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    return (
      <section aria-labelledby="oturum-baslik" className={`${CARD} p-5 sm:p-6`}>
        <h1 id="oturum-baslik" className="sr-only">
          Devam eden oturum
        </h1>
        <div className="flex flex-col items-center gap-5 text-center lg:flex-row lg:justify-between lg:gap-8 lg:text-left">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
              <span className="inline-block bg-brand-50 text-brand-700 text-xs font-medium px-3 py-1 rounded-full uppercase tracking-wide dark:bg-brand-500/20 dark:text-brand-300">
                {SESSION_TYPE_LABEL[active.type]}
              </span>
              {pending && <StatusChip tone="slate">Bekliyor</StatusChip>}
              {ended && <StatusChip tone="emerald">Süre doldu</StatusChip>}
              {paused && !ended && <StatusChip tone="amber">Duraklatıldı</StatusChip>}
            </div>

            {pending ? (
              <>
                <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Başlamasına kalan
                </p>
                <div className="mt-1 font-mono text-5xl sm:text-6xl font-bold tabular-nums tracking-tight text-slate-400 dark:text-slate-500">
                  {formatHHMMSS(pendingSec)}
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Saat {startClock} olunca sayaç kendiliğinden başlar.
                  {endLabel && ` Bitiş ${endLabel}.`}
                </p>
              </>
            ) : (
              <>
                {/* Duraklatılınca ya da süre dolunca rakamlar sönükleşir: durum etikete bakmadan okunur. */}
                <div
                  className={`mt-3 font-mono text-5xl sm:text-6xl font-bold tabular-nums tracking-tight transition-colors duration-200 ease-out-quart ${
                    paused || ended
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-brand-600 dark:text-brand-400'
                  }`}
                >
                  {formatHHMMSS(elapsedSec)}
                </div>
                {ended ? (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Sayaç saat {endLabel} olunca durdu. Kaydederken yer ve dersleri seçersin.
                  </p>
                ) : (
                  info && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{info}</p>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-3 lg:justify-end">
            {pending ? (
              <button
                type="button"
                onClick={startNow}
                className={`bg-brand-600 hover:bg-brand-700 text-white font-medium px-8 py-3 rounded-xl ${pressable} ${ring}`}
              >
                Şimdi başlat
              </button>
            ) : ended ? (
              <button
                type="button"
                onClick={onFinish}
                className={`bg-brand-600 hover:bg-brand-700 text-white font-medium px-8 py-3 rounded-xl ${pressable} ${ring}`}
              >
                Kaydet
              </button>
            ) : (
              <>
                {paused ? (
                  <button
                    type="button"
                    onClick={resume}
                    className="bg-teal-600 hover:bg-teal-700 text-white font-medium px-6 py-3 rounded-xl transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
                  >
                    Devam Et
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={pause}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium px-6 py-3 rounded-xl transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-100 dark:focus-visible:ring-offset-slate-800"
                  >
                    Duraklat
                  </button>
                )}
                <button
                  type="button"
                  onClick={onFinish}
                  className={`bg-brand-600 hover:bg-brand-700 text-white font-medium px-8 py-3 rounded-xl ${pressable} ${ring}`}
                >
                  Bitir
                </button>
              </>
            )}
            {cancelBtn}
          </div>
        </div>
      </section>
    );
  }

  const desc = TYPES.find((t) => t.value === picked)?.desc;
  const lecture = isPrivateLesson(picked);
  const scheduling = lecture && startMode === 'at';
  const now = new Date();
  const startAt = scheduling ? clockToDate(clock, now) : null;
  const endAt = lecture && endClock ? clockAfter(endClock, startAt ?? now) : null;

  const onStart = () => {
    if (!lecture) {
      start(picked);
      return;
    }
    if (scheduling && !startAt) return;
    const startMs = startAt ? startAt.getTime() : Date.now();
    const endMs = endClock ? clockAfter(endClock, new Date(startMs))?.getTime() : undefined;
    start(picked, startMs, endMs);
  };

  return (
    <section aria-labelledby="oturum-baslik" className={`${CARD} p-5 sm:p-6`}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-8">
        <div className="min-w-0">
          <h1 id="oturum-baslik" className="text-lg font-semibold mb-3 dark:text-slate-100">
            Yeni oturum
          </h1>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {TYPES.map((t) => {
              const on = picked === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setPicked(t.value)}
                  aria-pressed={on}
                  className={`rounded-xl border px-3 py-3 text-left text-sm font-medium ${pressable} ${ring} ${
                    on
                      ? 'border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500 dark:bg-brand-500/20 dark:text-brand-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700/40'
                  }`}
                >
                  {SESSION_TYPE_LABEL[t.value]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Seçilen türün açıklaması + başlat: geniş ekranda ayrı sütun, dar ekranda altta. */}
        <div className="flex flex-col justify-end gap-3 lg:border-l lg:border-slate-200 lg:pl-8 lg:dark:border-slate-700">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-800 dark:text-slate-100">
              {SESSION_TYPE_LABEL[picked]}:
            </span>{' '}
            {desc}
          </p>

          {lecture && (
            <div className="space-y-3">
              <Segmented
                value={startMode}
                onChange={(mode) => {
                  setStartMode(mode);
                  if (mode === 'at') setClock(formatTimeOfDay(new Date()));
                }}
                ariaLabel="Ne zaman başlasın"
                size="md"
                options={[
                  { value: 'now', label: 'Hemen' },
                  { value: 'at', label: 'Saat seç' },
                ]}
              />
              {scheduling && (
                <label className="block">
                  <span className={FIELD_LABEL}>Başlangıç saati</span>
                  <input
                    type="time"
                    value={clock}
                    onChange={(e) => setClock(e.target.value)}
                    className={inputBase}
                  />
                  {startAt && <span className={HINT}>{startHint(startAt, now)}</span>}
                </label>
              )}
              <label className="block">
                <span className={FIELD_LABEL}>
                  Bitiş saati{' '}
                  <span className="font-normal text-slate-400 dark:text-slate-500">(opsiyonel)</span>
                </span>
                <input
                  type="time"
                  value={endClock}
                  onChange={(e) => setEndClock(e.target.value)}
                  className={inputBase}
                />
                {endAt && (
                  <span className={HINT}>
                    Bitir denmezse sayaç saat {formatTimeOfDay(endAt)} olunca durur (toplam{' '}
                    {formatHours((endAt.getTime() - (startAt ?? now).getTime()) / 1000)}).
                  </span>
                )}
              </label>
            </div>
          )}

          <button
            type="button"
            onClick={onStart}
            disabled={scheduling && !startAt}
            className={`w-full bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-medium py-3 rounded-xl ${pressable} ${ring}`}
          >
            Başlat
          </button>
          <Link
            to="/manual"
            className={`self-center text-sm text-slate-600 hover:text-brand-600 underline underline-offset-2 rounded px-1 ${ring} dark:text-slate-300 dark:hover:text-brand-400`}
          >
            Manuel/ekstra giriş yap
          </Link>
        </div>
      </div>
    </section>
  );
}
