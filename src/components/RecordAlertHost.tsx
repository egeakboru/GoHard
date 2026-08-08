import { useEffect, useState } from 'react';
import { useRecordAlerts, type RecordAlert } from '../hooks/useRecordAlerts';
import { useModalMount } from './calendar/useModalMount';
import { formatHours } from '../lib/time';
import { SCOPE_LABEL, METRIC_LABEL, type RecordScope } from '../lib/recordAlerts';

// Kapsamına göre farklı renk (haftalık / aylık / tüm zamanlar).
const SCOPE_STYLE: Record<RecordScope, string> = {
  week: 'from-sky-500 to-cyan-500 ring-sky-300/50',
  month: 'from-violet-500 to-fuchsia-500 ring-violet-300/50',
  allTime: 'from-amber-500 to-orange-500 ring-amber-300/50',
};

const AUTO_DISMISS_MS = 6000;

export default function RecordAlertHost() {
  const { alerts, dismiss } = useRecordAlerts();

  if (alerts.length === 0) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 w-[calc(100%-1.5rem)] max-w-sm pointer-events-none">
      {alerts.map((a) => (
        <RecordToast key={a.id} alert={a} onDismiss={() => dismiss(a.id)} />
      ))}
    </div>
  );
}

function RecordToast({ alert, onDismiss }: { alert: RecordAlert; onDismiss: () => void }) {
  const [open, setOpen] = useState(true);
  const mounted = useModalMount(open);

  useEffect(() => {
    const t = window.setTimeout(() => setOpen(false), AUTO_DISMISS_MS);
    return () => window.clearTimeout(t);
  }, []);

  // Çıkış animasyonu bittikten sonra gerçekten kaldır.
  useEffect(() => {
    if (open) return;
    const t = window.setTimeout(onDismiss, 180);
    return () => window.clearTimeout(t);
  }, [open, onDismiss]);

  const valueText =
    alert.metric === 'studyTime' ? formatHours(alert.value) : `${alert.value} soru`;

  return (
    <button
      type="button"
      onClick={() => setOpen(false)}
      className={
        'pointer-events-auto w-full text-left rounded-2xl px-4 py-3 shadow-lg text-white ' +
        'bg-gradient-to-r ring-1 ' +
        SCOPE_STYLE[alert.scope] +
        ' transition-[opacity,transform] duration-200 ease-out-quart ' +
        (mounted ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3')
      }
      aria-live="polite"
    >
      <div className="flex items-center gap-2">
        <span className="text-xl leading-none">🏆</span>
        <div className="min-w-0">
          <p className="font-semibold leading-tight">
            {SCOPE_LABEL[alert.scope]} rekor kırıldı!
          </p>
          <p className="text-sm text-white/90 leading-tight">
            {METRIC_LABEL[alert.metric]}: <span className="font-semibold">{valueText}</span>
          </p>
        </div>
      </div>
    </button>
  );
}
