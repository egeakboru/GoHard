import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Timer from '../components/Timer';
import { useActiveSession } from '../hooks/useActiveSession';
import { SESSION_TYPE_LABEL, type SessionType } from '../types';
import { pressable, focusRing, focusRingNeutral } from '../lib/ui';

interface TypeMeta {
  value: SessionType;
  title: string;
  desc: string;
}

const TYPES: TypeMeta[] = [
  { value: 'question', title: 'Soru Çözümü', desc: 'Soru sayısı ve doğru sayısı.' },
  { value: 'topic', title: 'Konu Çalışma', desc: 'Sadece ders ve süre.' },
  { value: 'questionTopic', title: 'Soru + Konu', desc: 'Hem soru hem konu; ayrı kaynak.' },
  { value: 'mock', title: 'Deneme', desc: 'Tam deneme; soru ve doğru sayısı.' },
  { value: 'review', title: 'Yanlış Kontrol', desc: 'Yanlışları gözden geçirme süresi.' },
  { value: 'private', title: 'Özel Ders', desc: 'Hoca ile birebir; sadece süre.' },
];

export default function Home() {
  const { active, elapsedSec, paused, start, clear, pause, resume } = useActiveSession();
  const [picked, setPicked] = useState<SessionType>('question');
  const navigate = useNavigate();

  const onFinish = () => {
    if (!active) return;
    // Eğer hâlâ duraklatılmışsa önce devam ettir ki son aralık kapansın.
    let pauses = active.pauses ?? [];
    const last = pauses[pauses.length - 1];
    if (last && last.resumedAt === null) {
      pauses = [...pauses.slice(0, -1), { ...last, resumedAt: Date.now() }];
    }
    const endedAtMs = Date.now();
    const startedAtMs = active.startedAt;
    const pauseMs = pauses.reduce(
      (s, p) => s + Math.max(0, (p.resumedAt ?? endedAtMs) - p.pausedAt),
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

  if (active) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm dark:bg-slate-800 dark:border-slate-700">
          <div className="text-center mb-6 flex flex-col items-center gap-2">
            <span className="inline-block bg-brand-50 text-brand-700 text-xs font-medium px-3 py-1 rounded-full uppercase tracking-wide dark:bg-brand-500/20 dark:text-brand-300">
              {SESSION_TYPE_LABEL[active.type]}
            </span>
            {paused && (
              <span
                className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-900/60"
                role="status"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Duraklatıldı
              </span>
            )}
          </div>
          <Timer seconds={elapsedSec} label={paused ? 'Duraklatıldı' : 'Çalışma süresi'} />

          <div className="mt-8 flex flex-wrap gap-3 justify-center">
            {paused ? (
              <button
                onClick={resume}
                className="bg-teal-600 hover:bg-teal-700 text-white font-medium px-6 py-3 rounded-xl transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
              >
                Devam Et
              </button>
            ) : (
              <button
                onClick={pause}
                className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium px-6 py-3 rounded-xl transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-100"
              >
                Duraklat
              </button>
            )}
            <button
              onClick={onFinish}
              className="bg-brand-600 hover:bg-brand-700 text-white font-medium px-8 py-3 rounded-xl transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
            >
              Bitir
            </button>
            <button
              onClick={() => {
                if (confirm('Aktif oturumu iptal et? Kayıt yapılmayacak.')) clear();
              }}
              className={`text-slate-600 hover:bg-slate-100 px-6 py-3 rounded-xl ${pressable} ${focusRingNeutral} dark:text-slate-300 dark:hover:bg-slate-700`}
            >
              İptal
            </button>
          </div>

          {(active.pauses?.length ?? 0) > 0 && (
            <div className="mt-6 text-xs text-slate-500 dark:text-slate-400 text-center">
              Bu oturumda {active.pauses!.length} mola verildi.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm dark:bg-slate-800 dark:border-slate-700">
        <h1 className="text-2xl font-bold mb-6 dark:text-slate-100">Yeni Oturum</h1>

        <div className="grid grid-cols-2 gap-3 mb-8">
          {TYPES.map((t) => (
            <TypeOption
              key={t.value}
              value={t.value}
              picked={picked}
              onPick={setPicked}
              title={t.title}
              desc={t.desc}
            />
          ))}
        </div>

        <button
          onClick={() => start(picked)}
          className="w-full bg-brand-600 hover:bg-brand-700 text-white font-medium py-3 rounded-xl transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
        >
          Başlat
        </button>

        <div className="mt-6 text-center">
          <Link
            to="/manual"
            className="text-sm text-slate-600 hover:text-brand-600 underline dark:text-slate-300 dark:hover:text-brand-400"
          >
            Manuel/ekstra giriş yap
          </Link>
        </div>
      </div>
    </div>
  );
}

function TypeOption({
  value,
  picked,
  onPick,
  title,
  desc,
}: {
  value: SessionType;
  picked: SessionType;
  onPick: (v: SessionType) => void;
  title: string;
  desc: string;
}) {
  const active = picked === value;
  return (
    <button
      type="button"
      onClick={() => onPick(value)}
      aria-pressed={active}
      className={`text-left rounded-xl border-2 p-4 ${pressable} ${focusRing} ${
        active
          ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/20'
          : 'border-slate-200 hover:border-slate-300 bg-white dark:border-slate-700 dark:hover:border-slate-600 dark:bg-slate-800'
      }`}
    >
      <div className="font-semibold text-slate-900 dark:text-slate-100">{title}</div>
      <div className="text-xs text-slate-500 mt-1 dark:text-slate-400">{desc}</div>
    </button>
  );
}
