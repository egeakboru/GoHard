import type { Subject } from '../types';

// 10 öntanımlı, birbirinden ayırt edilebilir renk paleti.
export const PALETTE: string[] = [
  '#3b7dff', // mavi
  '#10b981', // yeşil
  '#ef4444', // kırmızı
  '#f59e0b', // amber
  '#8b5cf6', // mor
  '#ec4899', // pembe
  '#06b6d4', // camgöbeği
  '#f97316', // turuncu
  '#14b8a6', // teal
  '#6366f1', // indigo
];

export const FALLBACK_COLOR = '#94a3b8'; // slate-400, ders silinmiş/eksik

/** Index'e göre paletten döner (mod ile sarar). Yeni ders eklerken varsayılan. */
export function paletteAt(index: number): string {
  return PALETTE[((index % PALETTE.length) + PALETTE.length) % PALETTE.length];
}

/**
 * Özel ders (private) segmentlerinin grafik dolgusu: ders renginin üstüne 45°
 * yarı saydam beyaz şeritler. Ders rengi korunur — sadece "taralı" doku özel
 * dersi diğer çalışmalardan ayırır; açık/koyu temada da okunur kalır.
 *
 * Şeritler ayrı bir katman; taban renk düz kalır. Böylece gradyan katmanı
 * desteklenmeyen/işlenemeyen bir ortamda bile ders rengi görünmeye devam eder.
 */
export function stripedFill(color: string): string {
  return (
    'repeating-linear-gradient(45deg, rgba(255,255,255,0.55) 0 3px, ' +
    `rgba(255,255,255,0) 3px 7px), ${color}`
  );
}

/** Bir ders için ekrana basacağımız rengi döner (yoksa fallback). */
export function colorForSubject(subject?: Subject | null): string {
  return subject?.color || FALLBACK_COLOR;
}

/**
 * Subject ID → renk eşlemesi. Eğer ders'in kayıtlı bir rengi yoksa,
 * listedeki sırasına göre paletten bir renk atar (her ders ayrı renk).
 */
export function buildSubjectColorMap(subjects: Subject[]): Record<string, string> {
  const map: Record<string, string> = {};
  subjects.forEach((s, i) => {
    map[s.id] = s.color || paletteAt(i);
  });
  return map;
}
