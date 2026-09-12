// Tool çıktılarını modelin ucuza okuyabileceği düz metne çevirir.
// JSON yerine hizalanmış tablo: aynı bilgi için belirgin biçimde daha az token.

import { fmtHours } from './time.mjs';

/**
 * Basit metin tablosu. `align` dizisinde 'r' verilen sütunlar sağa yaslanır.
 * Boş satır listesi verilirse `empty` metnini döner.
 */
export function table(headers, rows, { align = [], empty = '(kayıt yok)' } = {}) {
  if (rows.length === 0) return empty;
  const cells = [headers, ...rows].map((r) => r.map((c) => String(c ?? '')));
  const widths = headers.map((_, i) =>
    Math.max(...cells.map((r) => [...(r[i] ?? '')].length)),
  );
  const pad = (s, i) => {
    const len = [...s].length;
    const fill = ' '.repeat(Math.max(0, widths[i] - len));
    return align[i] === 'r' ? fill + s : s + fill;
  };
  const line = (r) => r.map(pad).join('  ').trimEnd();
  return [line(cells[0]), widths.map((w) => '-'.repeat(w)).join('  '), ...cells.slice(1).map(line)].join(
    '\n',
  );
}

export function pct(value) {
  if (value == null) return '—';
  return `%${value.toFixed(0)}`;
}

export function ratio(correct, total) {
  if (!total) return '—';
  return `%${((correct / total) * 100).toFixed(0)}`;
}

export { fmtHours };

/**
 * Toplamları tek satırlık özet halinde yazar. Doğru oranı yalnızca sonucu
 * bilinen sorulardan hesaplanır (sonucu girilmemiş deneme hariç).
 */
export function statsLine(stats) {
  const parts = [`${fmtHours(stats.totalSec)} çalışma`];
  if (stats.privateSec > 0) parts.push(`(${fmtHours(stats.privateSec)} ders dinleme)`);
  if (stats.totalQuestions > 0) {
    parts.push(
      `${stats.totalQuestions} soru, ${stats.totalCorrect} doğru (${ratio(
        stats.totalCorrect,
        stats.gradedQuestions ?? stats.totalQuestions,
      )})`,
    );
  }
  parts.push(`${stats.sessionCount} oturum`);
  if (stats.pendingExamCount > 0) {
    parts.push(`${stats.pendingExamCount} denemenin sonucu bekleniyor`);
  }
  return parts.join(' · ');
}

/** MCP tool sonucu sarmalayıcısı. */
export function text(body) {
  return { content: [{ type: 'text', text: body }] };
}

export function errorText(body) {
  return { content: [{ type: 'text', text: body }], isError: true };
}
