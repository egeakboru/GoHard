import { useEffect, useState } from 'react';
import { formatHHMMSS } from '../../lib/time';

interface Props {
  /** Çalışıyorsa başlangıç (epoch ms); null ise saat durur, yalnızca baseSec gösterilir. */
  startedAt?: number | null;
  /** Önceden birikmiş süre (kardiyoda durdurulup devam edilen). */
  baseSec?: number;
  className?: string;
}

/**
 * Kendi kendine tıklayan saat. Saniyelik yenileme yalnızca bu küçük bileşeni
 * render eder — antrenman listesinin tamamı her saniye yeniden çizilmez,
 * telefonda set girerken klavye takılmaz.
 */
export default function ElapsedClock({ startedAt, baseSec = 0, className = '' }: Props) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!startedAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  const running = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  return <span className={`tabular-nums ${className}`}>{formatHHMMSS(baseSec + running)}</span>;
}
