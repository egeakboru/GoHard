import { CARD } from './examUi';
import {
  EXAM_SECTIONS,
  PLACE_COLOR,
  allLeaves,
  formatNet,
  formatRank,
  isFlat,
  statsForLeaves,
  type SeriesStats,
} from '../../lib/exams';
import { EXAM_PLACE_LABEL, placeHasRank, type Exam, type ExamKind, type ExamPlace } from '../../types';

interface Props {
  /** Kronolojik (eskiden yeniye), tür + aralık + yer filtresi uygulanmış. */
  exams: Exam[];
  kind: ExamKind;
  places: ExamPlace[];
}

// Yer bazlı detay: her ortam için ders ders ortalama/en iyi/son net ve
// (okul ve dershane için) sıralama özeti.
export default function PlaceBreakdown({ exams, kind, places }: Props) {
  if (places.length === 0) return null;

  return (
    <div className="space-y-6">
      {places.map((place) => (
        <PlaceCard
          key={place}
          place={place}
          kind={kind}
          exams={exams.filter((e) => e.place === place)}
        />
      ))}
    </div>
  );
}

function PlaceCard({
  place,
  kind,
  exams,
}: {
  place: ExamPlace;
  kind: ExamKind;
  exams: Exam[];
}) {
  const color = PLACE_COLOR[place];
  const sections = EXAM_SECTIONS[kind];
  const overall = statsForLeaves(exams, allLeaves(kind));
  const ranks = exams
    .filter((e) => typeof e.rank === 'number' && e.rank > 0)
    .map((e) => e.rank as number);
  const showRank = placeHasRank(place) && ranks.length > 0;

  if (exams.length === 0) return null;

  return (
    <section className={`${CARD} overflow-hidden`}>
      <div
        className="flex items-center gap-2 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-700"
        style={{ boxShadow: `inset 3px 0 0 ${color}` }}
      >
        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {EXAM_PLACE_LABEL[place]} denemeleri
        </h3>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {exams.length} deneme
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-x divide-y sm:divide-y-0 divide-slate-100 dark:divide-slate-700">
        <Stat label="Ortalama net" value={formatNet(overall.avg)} />
        <Stat label="En yüksek net" value={formatNet(overall.best)} />
        <Stat
          label="Son net"
          value={overall.last != null ? formatNet(overall.last) : '—'}
        />
        {showRank ? (
          <>
            <Stat label="En iyi sıralama" value={formatRank(Math.min(...ranks))} />
            <Stat label="Son sıralama" value={formatRank(ranks[ranks.length - 1])} />
          </>
        ) : (
          <>
            <Stat label="En düşük net" value={formatNet(overall.worst)} />
            <Stat
              label="Doğru / Yanlış"
              value={`${overall.correct} / ${overall.wrong}`}
            />
          </>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-left dark:bg-slate-700/50 dark:text-slate-300">
            <tr>
              <th className="px-4 py-2 font-medium">Ders</th>
              <th className="px-3 py-2 font-medium text-right">Ort. net</th>
              <th className="px-3 py-2 font-medium text-right">En iyi</th>
              <th className="px-3 py-2 font-medium text-right">Son</th>
              <th className="px-3 py-2 font-medium text-right whitespace-nowrap">D / Y / Boş</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700 dark:text-slate-200">
            {sections.map((section) => {
              const sectionStats = statsForLeaves(exams, section.leaves);
              return [
                <Row
                  key={section.id}
                  label={section.name}
                  color={section.color}
                  stats={sectionStats}
                  strong
                />,
                ...(isFlat(section)
                  ? []
                  : section.leaves.map((leaf) => (
                      <Row
                        key={leaf.id}
                        label={leaf.name}
                        stats={statsForLeaves(exams, [leaf])}
                      />
                    ))),
              ];
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-slate-400 dark:text-slate-500">
        {label}
      </div>
      <div className="text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
        {value}
      </div>
    </div>
  );
}

function Row({
  label,
  color,
  stats,
  strong,
}: {
  label: string;
  color?: string;
  stats: SeriesStats;
  strong?: boolean;
}) {
  const empty = stats.n === 0;
  return (
    <tr className={strong ? '' : 'text-slate-600 dark:text-slate-300'}>
      <td className={`px-4 py-2 ${strong ? 'font-medium' : 'pl-9 text-[13px]'}`}>
        <span className="flex items-center gap-2">
          {color && (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: color }}
            />
          )}
          {label}
        </span>
      </td>
      <td className="px-3 py-2 text-right tabular-nums font-medium">
        {empty ? <Dash /> : formatNet(stats.avg)}
      </td>
      <td className="px-3 py-2 text-right tabular-nums">
        {empty ? <Dash /> : formatNet(stats.best)}
      </td>
      <td className="px-3 py-2 text-right tabular-nums">
        {empty || stats.last == null ? <Dash /> : formatNet(stats.last)}
      </td>
      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap text-xs">
        {empty ? (
          <Dash />
        ) : (
          <>
            <span className="text-emerald-600 dark:text-emerald-400">{stats.correct}</span>
            {' / '}
            <span className="text-red-600 dark:text-red-400">{stats.wrong}</span>
            {' / '}
            <span className="text-slate-400 dark:text-slate-500">{stats.blank}</span>
          </>
        )}
      </td>
    </tr>
  );
}

function Dash() {
  return <span className="text-slate-300 dark:text-slate-600">—</span>;
}
