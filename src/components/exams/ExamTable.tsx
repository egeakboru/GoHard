import { Fragment, useEffect, useRef } from 'react';
import { CARD } from './examUi';
import { focusRing, pressable } from '../../lib/ui';
import {
  EXAM_SECTIONS,
  PLACE_COLOR,
  blankOf,
  formatNet,
  formatRank,
  hasResults,
  hasSection,
  isFlat,
  netOf,
  sectionNet,
  totalNet,
} from '../../lib/exams';
import { EXAM_PLACE_LABEL, placeHasRank, type Exam, type ExamKind } from '../../types';

interface Props {
  /** Görüntüleme sırası: yeniden eskiye. */
  exams: Exam[];
  kind: ExamKind;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onEdit: (exam: Exam) => void;
  onDelete: (exam: Exam) => void;
}

const fmtDate = (d: Date) =>
  d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: '2-digit' });

export default function ExamTable({
  exams,
  kind,
  selectedId,
  onSelect,
  onEdit,
  onDelete,
}: Props) {
  const sections = EXAM_SECTIONS[kind];
  const anyRank = exams.some((e) => e.rank != null);
  const selectedRef = useRef<HTMLTableRowElement | null>(null);
  const selectedCardRef = useRef<HTMLLIElement | null>(null);

  // Grafikten bir nokta seçilince ilgili satır görünür alana getirilir.
  useEffect(() => {
    if (!selectedId) return;
    const el = selectedRef.current ?? selectedCardRef.current;
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedId]);

  if (exams.length === 0) return null;

  return (
    <section className={`${CARD} overflow-hidden`}>
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-700">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Deneme listesi
        </h2>
        <p className="text-xs text-slate-500 mt-0.5 dark:text-slate-400">
          Satıra tıkla: ders ders doğru/yanlış/boş kırılımı açılır.
        </p>
      </div>

      {/* Masaüstü: tablo */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600 text-left dark:bg-slate-700/50 dark:text-slate-300">
            <tr>
              <th className="px-4 py-2 font-medium">Tarih</th>
              <th className="px-4 py-2 font-medium">Yer</th>
              {sections.map((s) => (
                <th key={s.id} className="px-3 py-2 font-medium text-right whitespace-nowrap">
                  {s.short}
                </th>
              ))}
              <th className="px-3 py-2 font-medium text-right">Toplam</th>
              {anyRank && <th className="px-3 py-2 font-medium text-right">Sıralama</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700 dark:text-slate-200">
            {exams.map((exam) => {
              const open = selectedId === exam.id;
              return (
                <Fragment key={exam.id}>
                  <tr
                    ref={open ? selectedRef : undefined}
                    onClick={() => onSelect(exam.id)}
                    className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/40 ${
                      open ? 'bg-brand-50/60 dark:bg-brand-500/10' : ''
                    }`}
                  >
                    <td className="px-4 py-2 whitespace-nowrap">
                      <span className="tabular-nums">{fmtDate(exam.takenAt.toDate())}</span>
                      {exam.name && (
                        <span className="block text-xs text-slate-500 dark:text-slate-400 truncate max-w-[14rem]">
                          {exam.name}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <PlaceBadge place={exam.place} />
                    </td>
                    {sections.map((s) => (
                      <td
                        key={s.id}
                        className="px-3 py-2 text-right tabular-nums whitespace-nowrap"
                      >
                        {hasSection(exam, s) ? (
                          formatNet(sectionNet(exam, s))
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">—</span>
                        )}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap">
                      {hasResults(exam) ? formatNet(totalNet(exam)) : <PendingBadge />}
                    </td>
                    {anyRank && (
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                        {exam.rank != null ? (
                          formatRank(exam.rank)
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                  {open && (
                    <tr className="bg-slate-50/70 dark:bg-slate-700/20">
                      <td colSpan={3 + sections.length + (anyRank ? 1 : 0)} className="px-4 py-4">
                        <ExamDetail exam={exam} onEdit={onEdit} onDelete={onDelete} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobil: kart listesi */}
      <ul className="md:hidden divide-y divide-slate-100 dark:divide-slate-700">
        {exams.map((exam) => {
          const open = selectedId === exam.id;
          return (
            <li key={exam.id} ref={open ? selectedCardRef : undefined}>
              <button
                type="button"
                onClick={() => onSelect(exam.id)}
                aria-expanded={open}
                className={`w-full text-left px-4 py-3 ${pressable} ${focusRing} ${
                  open ? 'bg-brand-50/60 dark:bg-brand-500/10' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <PlaceBadge place={exam.place} />
                      <span className="text-sm tabular-nums text-slate-600 dark:text-slate-300">
                        {fmtDate(exam.takenAt.toDate())}
                      </span>
                    </div>
                    {exam.name && (
                      <div className="text-xs text-slate-500 truncate mt-0.5 dark:text-slate-400">
                        {exam.name}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    {hasResults(exam) ? (
                      <>
                        <div className="text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatNet(totalNet(exam))}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {exam.rank != null ? `${formatRank(exam.rank)}. sıra` : 'net'}
                        </div>
                      </>
                    ) : (
                      <PendingBadge />
                    )}
                  </div>
                </div>
              </button>
              {open && (
                <div className="px-4 pb-4">
                  <ExamDetail exam={exam} onEdit={onEdit} onDelete={onDelete} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PlaceBadge({ place }: { place: Exam['place'] }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full"
      style={{ backgroundColor: `${PLACE_COLOR[place]}1f`, color: PLACE_COLOR[place] }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ backgroundColor: PLACE_COLOR[place] }}
      />
      {EXAM_PLACE_LABEL[place]}
    </span>
  );
}

function PendingBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
      Sonuç bekleniyor
    </span>
  );
}

// --- Açılan satır: ders ders D/Y/Boş/Net ---

function ExamDetail({
  exam,
  onEdit,
  onDelete,
}: {
  exam: Exam;
  onEdit: (exam: Exam) => void;
  onDelete: (exam: Exam) => void;
}) {
  const sections = EXAM_SECTIONS[exam.kind];
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {sections.map((section) => (
          <div
            key={section.id}
            className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex items-center gap-2 px-3 py-1.5 border-b border-slate-100 dark:border-slate-700">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: section.color }}
              />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                {section.name}
              </span>
              <span className="ml-auto text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {hasSection(exam, section) ? formatNet(sectionNet(exam, section)) : '—'}
              </span>
            </div>
            <table className="w-full text-[11px]">
              <tbody className="divide-y divide-slate-50 dark:divide-slate-700/60">
                {section.leaves.map((leaf) => {
                  const r = exam.results?.[leaf.id];
                  return (
                    <tr key={leaf.id} className="text-slate-600 dark:text-slate-300">
                      <td className="px-3 py-1 truncate">
                        {isFlat(section) ? 'D / Y / Boş' : leaf.name}
                      </td>
                      <td className="px-2 py-1 text-right tabular-nums whitespace-nowrap">
                        {r ? (
                          <>
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {r.correct}
                            </span>
                            {' / '}
                            <span className="text-red-600 dark:text-red-400">{r.wrong}</span>
                            {' / '}
                            <span className="text-slate-400 dark:text-slate-500">
                              {blankOf(r, leaf.count)}
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-600">girilmedi</span>
                        )}
                      </td>
                      <td className="px-3 py-1 text-right tabular-nums font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap">
                        {r ? formatNet(netOf(r)) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-xs text-slate-500 dark:text-slate-400 min-w-0">
          {exam.rank != null && placeHasRank(exam.place) && (
            <span className="mr-3">
              Sıralama:{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {formatRank(exam.rank)}
              </span>
            </span>
          )}
          {exam.note && <span className="italic">{exam.note}</span>}
        </div>
        <div className="flex gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(exam)}
            className={`text-xs font-medium text-brand-600 hover:text-brand-700 rounded px-1 ${focusRing} dark:text-brand-300`}
          >
            {hasResults(exam) ? 'Düzenle' : 'Sonuçları gir'}
          </button>
          <button
            type="button"
            onClick={() => onDelete(exam)}
            className={`text-xs font-medium text-red-600 hover:text-red-700 rounded px-1 ${focusRing} dark:text-red-400`}
          >
            Sil
          </button>
        </div>
      </div>
    </div>
  );
}
