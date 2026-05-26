import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Timer from '../components/Timer';
import { useActiveSession } from '../hooks/useActiveSession';
import type { SessionType } from '../types';

export default function Home() {
  const { active, elapsedSec, start, clear } = useActiveSession();
  const [picked, setPicked] = useState<SessionType>('question');
  const navigate = useNavigate();

  const onFinish = () => {
    if (!active) return;
    const endedAtMs = Date.now();
    const startedAtMs = active.startedAt;
    const durationSec = Math.max(1, Math.floor((endedAtMs - startedAtMs) / 1000));
    const type = active.type;
    clear();
    navigate('/session/finish', {
      state: { type, startedAtMs, endedAtMs, durationSec },
    });
  };

  if (active) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm dark:bg-slate-800 dark:border-slate-700">
          <div className="text-center mb-6">
            <span className="inline-block bg-brand-50 text-brand-700 text-xs font-medium px-3 py-1 rounded-full uppercase tracking-wide dark:bg-brand-500/20 dark:text-brand-300">
              {active.type === 'question' ? 'Soru Çözümü' : 'Konu Çalışma'}
            </span>
          </div>
          <Timer seconds={elapsedSec} label="Çalışma süresi" />
          <div className="mt-10 flex gap-3 justify-center">
            <button
              onClick={onFinish}
              className="bg-brand-500 hover:bg-brand-600 text-white font-medium px-8 py-3 rounded-xl"
            >
              Bitir
            </button>
            <button
              onClick={() => {
                if (confirm('Aktif oturumu iptal et? Kayıt yapılmayacak.')) clear();
              }}
              className="text-slate-600 hover:bg-slate-100 px-6 py-3 rounded-xl dark:text-slate-300 dark:hover:bg-slate-700"
            >
              İptal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm dark:bg-slate-800 dark:border-slate-700">
        <h1 className="text-2xl font-bold mb-6 dark:text-slate-100">Yeni Oturum</h1>

        <div className="grid grid-cols-2 gap-3 mb-8">
          <TypeOption
            value="question"
            picked={picked}
            onPick={setPicked}
            title="Soru Çözümü"
            desc="Soru sayısı ve doğru sayısı gireceksin."
          />
          <TypeOption
            value="topic"
            picked={picked}
            onPick={setPicked}
            title="Konu Çalışma"
            desc="Sadece ders ve süre kaydedilir."
          />
        </div>

        <button
          onClick={() => start(picked)}
          className="w-full bg-brand-500 hover:bg-brand-600 text-white font-medium py-3 rounded-xl"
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
      className={`text-left rounded-xl border-2 p-4 transition ${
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
