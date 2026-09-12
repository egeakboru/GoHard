import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { addExam, updateExam } from '../../lib/db';
import { inputBase } from '../../lib/ui';
import { useModalMount } from '../calendar/useModalMount';
import {
  EXAM_SECTIONS,
  OFFICIAL_DURATION_MIN,
  PLACE_COLOR,
  blankOf,
  formatNet,
  isFlat,
  netOf,
  sectionCount,
  type ExamLeaf,
  type ExamSection,
} from '../../lib/exams';
import {
  EXAM_KINDS,
  EXAM_KIND_LABEL,
  EXAM_PLACES,
  EXAM_PLACE_LABEL,
  placeHasRank,
  type Exam,
  type ExamKind,
  type ExamPlace,
  type ExamResult,
} from '../../types';
import { CLOSE_BTN, GHOST_BTN, PRIMARY_BTN, SEGMENT_ACTIVE, SEGMENT_INACTIVE } from './examUi';

// Yaprak başına ham giriş: boş string = "bu derse hiç girilmedi".
type Draft = Record<string, { d: string; w: string }>;

interface Props {
  open: boolean;
  editing?: Exam | null;
  /** Yeni kayıtta ön seçili tür (analizde hangi sekmedeysen o gelsin). */
  defaultKind?: ExamKind;
  onClose: () => void;
}

function todayLocalISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function dateInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function timeInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function draftFromExam(exam: Exam): Draft {
  const draft: Draft = {};
  for (const [id, r] of Object.entries(exam.results ?? {})) {
    draft[id] = { d: String(r.correct ?? 0), w: String(r.wrong ?? 0) };
  }
  return draft;
}

const NUM = (v: string) => (v.trim() === '' ? 0 : Number(v));

export default function ExamFormModal({ open, editing, defaultKind = 'tyt', onClose }: Props) {
  const { user } = useAuth();
  const mounted = useModalMount(open);
  const isEdit = !!editing;

  const [kind, setKind] = useState<ExamKind>(defaultKind);
  const [place, setPlace] = useState<ExamPlace>('home');
  const [name, setName] = useState('');
  const [date, setDate] = useState(todayLocalISO);
  const [rank, setRank] = useState('');
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState<Draft>({});
  const [durationMin, setDurationMin] = useState('');
  const [startTime, setStartTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal her açılışta düzenlenen kayda (ya da boş forma) sıfırlanır.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    if (editing) {
      setKind(editing.kind);
      setPlace(editing.place);
      setName(editing.name ?? '');
      setDate(dateInputValue(editing.takenAt.toDate()));
      setRank(editing.rank != null ? String(editing.rank) : '');
      setNote(editing.note ?? '');
      setDraft(draftFromExam(editing));
      setDurationMin(
        String(
          editing.durationSec != null
            ? Math.round(editing.durationSec / 60)
            : OFFICIAL_DURATION_MIN[editing.kind],
        ),
      );
      setStartTime(editing.startedAt ? timeInputValue(editing.startedAt.toDate()) : '');
    } else {
      setKind(defaultKind);
      setPlace('home');
      setName('');
      setDate(todayLocalISO());
      setRank('');
      setNote('');
      setDraft({});
      setDurationMin(String(OFFICIAL_DURATION_MIN[defaultKind]));
      setStartTime('');
    }
  }, [open, editing, defaultKind]);

  const sections = EXAM_SECTIONS[kind];

  const setLeaf = (leafId: string, field: 'd' | 'w', value: string) => {
    // Negatif ve ondalık girişi baştan ele: sadece rakam kabul edilir.
    const clean = value.replace(/[^0-9]/g, '');
    setDraft((prev) => {
      const cur = prev[leafId] ?? { d: '', w: '' };
      const next = { ...cur, [field]: clean };
      if (next.d === '' && next.w === '') {
        const { [leafId]: _drop, ...rest } = prev;
        return rest;
      }
      return { ...prev, [leafId]: next };
    });
  };

  // Tür değişince yapraklar tamamen değişir → giriş sıfırlanır.
  const changeKind = (next: ExamKind) => {
    if (next === kind) return;
    setKind(next);
    setDraft({});
    // Süreye dokunulmadıysa yeni türün resmi süresi gelir.
    if (durationMin === String(OFFICIAL_DURATION_MIN[kind])) {
      setDurationMin(String(OFFICIAL_DURATION_MIN[next]));
    }
  };

  // Senkron öncesi eklenen denemeler istatistiğe yansımaz; süre alanları onlarda gizli.
  const syncs = !editing || !!editing.syncStats;

  const resultOf = (leaf: ExamLeaf): ExamResult | undefined => {
    const raw = draft[leaf.id];
    if (!raw) return undefined;
    return { correct: NUM(raw.d), wrong: NUM(raw.w) };
  };

  const overflowIds = useMemo(() => {
    const ids = new Set<string>();
    for (const section of sections) {
      for (const leaf of section.leaves) {
        const r = resultOf(leaf);
        if (r && r.correct + r.wrong > leaf.count) ids.add(leaf.id);
      }
    }
    return ids;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, sections]);

  const total = useMemo(() => {
    let net = 0;
    let filled = 0;
    for (const section of sections) {
      for (const leaf of section.leaves) {
        const r = resultOf(leaf);
        if (!r) continue;
        filled++;
        net += netOf(r);
      }
    }
    return { net, filled };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, sections]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!date) return setError('Tarih seç.');
    const durationSec = Math.round(Number(durationMin) * 60);
    if (syncs && !(durationSec > 0)) return setError('Geçerli bir süre gir.');
    if (overflowIds.size > 0) {
      return setError('Bir derste doğru + yanlış, soru sayısını aşamaz.');
    }

    const results: Record<string, ExamResult> = {};
    for (const section of sections) {
      for (const leaf of section.leaves) {
        const r = resultOf(leaf);
        if (r) results[leaf.id] = r;
      }
    }

    setBusy(true);
    setError(null);
    try {
      const startedAt = syncs && startTime ? new Date(`${date}T${startTime}:00`) : null;
      const input = {
        kind,
        place,
        name,
        takenAt: new Date(`${date}T12:00:00`),
        results,
        rank: rank.trim() ? Number(rank) : undefined,
        note,
        ...(syncs
          ? {
              syncStats: editing ? undefined : true,
              durationSec,
              startedAt,
              endedAt: startedAt ? new Date(startedAt.getTime() + durationSec * 1000) : null,
            }
          : {}),
      };
      if (editing) await updateExam(user.uid, editing.id, input);
      else await addExam(user.uid, input);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className={
        'fixed inset-0 z-30 bg-black/40 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto ' +
        `transition-opacity duration-150 ease-out-quart ${mounted ? 'opacity-100' : 'opacity-0'}`
      }
      onClick={onClose}
    >
      <div
        className={
          'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl my-4 max-h-[92vh] flex flex-col origin-center ' +
          'transition-[transform,opacity] duration-200 ease-out-quart ' +
          (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
        }
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'Denemeyi düzenle' : 'Yeni deneme'}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-lg font-semibold dark:text-slate-100">
            {isEdit ? 'Denemeyi Düzenle' : 'Yeni Deneme'}
          </h2>
          <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-200">
              Deneme türü
            </span>
            <div className="flex gap-2">
              {EXAM_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => changeKind(k)}
                  aria-pressed={kind === k}
                  className={kind === k ? SEGMENT_ACTIVE : SEGMENT_INACTIVE}
                >
                  {EXAM_KIND_LABEL[k]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-200">
              Nerede çözüldü
            </span>
            <div className="flex gap-2">
              {EXAM_PLACES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlace(p)}
                  aria-pressed={place === p}
                  className={place === p ? SEGMENT_ACTIVE : SEGMENT_INACTIVE}
                  style={place === p ? { backgroundColor: PLACE_COLOR[p], borderColor: PLACE_COLOR[p] } : undefined}
                >
                  {EXAM_PLACE_LABEL[p]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-200">
                Tarih
              </span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className={inputBase}
              />
            </label>
            <label className="block">
              <span className="block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-200">
                Deneme adı <span className="font-normal text-slate-400">(opsiyonel)</span>
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ör. 3D TYT 5"
                className={inputBase}
              />
            </label>
          </div>

          {placeHasRank(place) && (
            <label className="block sm:w-1/2 sm:pr-1.5">
              <span className="block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-200">
                Sıralama <span className="font-normal text-slate-400">(opsiyonel)</span>
              </span>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={rank}
                onChange={(e) => setRank(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="ör. 124"
                className={inputBase}
              />
            </label>
          )}

          {syncs && (
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-200">
                  Süre (dk)
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={durationMin}
                  onChange={(e) => setDurationMin(e.target.value.replace(/[^0-9]/g, ''))}
                  className={inputBase}
                />
              </label>
              <label className="block">
                <span className="block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-200">
                  Başlangıç saati <span className="font-normal text-slate-400">(opsiyonel)</span>
                </span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className={inputBase}
                />
              </label>
              <p className="sm:col-span-2 text-xs text-slate-500 dark:text-slate-400">
                YKS27 istatistiğine "Deneme" olarak yansır. Doğru/yanlışı şimdi ya da sonra
                girebilirsin; girilene kadar yalnızca soru sayısı sayılır.
              </p>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Ders netleri
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Net = D − Y/4 · boş bırakılan ders sayılmaz
              </span>
            </div>

            {sections.map((section) => (
              <SectionFields
                key={section.id}
                section={section}
                draft={draft}
                overflowIds={overflowIds}
                onChange={setLeaf}
              />
            ))}
          </div>

          <label className="block">
            <span className="block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-200">
              Not <span className="font-normal text-slate-400">(opsiyonel)</span>
            </span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="ör. son 20 dakika yetişmedi"
              className={inputBase}
            />
          </label>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="text-sm text-slate-600 dark:text-slate-300">
              Toplam net:{' '}
              <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {formatNet(total.net)}
              </span>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className={GHOST_BTN}>
                İptal
              </button>
              <button type="submit" disabled={busy} className={PRIMARY_BTN}>
                {busy ? 'Kaydediliyor…' : isEdit ? 'Güncelle' : 'Kaydet'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

// --- Bölüm kutusu ---

function SectionFields({
  section,
  draft,
  overflowIds,
  onChange,
}: {
  section: ExamSection;
  draft: Draft;
  overflowIds: Set<string>;
  onChange: (leafId: string, field: 'd' | 'w', value: string) => void;
}) {
  const flat = isFlat(section);
  const net = section.leaves.reduce((n, leaf) => {
    const raw = draft[leaf.id];
    return n + (raw ? netOf({ correct: NUM(raw.d), wrong: NUM(raw.w) }) : 0);
  }, 0);
  const filled = section.leaves.some((l) => draft[l.id]);

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden dark:border-slate-700">
      <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-700/40">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: section.color }}
        />
        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
          {section.name}
        </span>
        <span className="text-xs text-slate-400 dark:text-slate-500">
          {sectionCount(section)} soru
        </span>
        <span className="ml-auto text-sm tabular-nums text-slate-600 dark:text-slate-300">
          {filled ? `${formatNet(net)} net` : '—'}
        </span>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-700">
        {section.leaves.map((leaf) => (
          <LeafRow
            key={leaf.id}
            leaf={leaf}
            label={flat ? 'Doğru / Yanlış' : leaf.name}
            raw={draft[leaf.id]}
            overflow={overflowIds.has(leaf.id)}
            onChange={onChange}
          />
        ))}
      </div>
    </div>
  );
}

const NUM_INPUT =
  'w-14 rounded-lg border px-2 py-1.5 text-center text-sm tabular-nums ' +
  'transition-[border-color,box-shadow] duration-150 ease-out-quart ' +
  'focus:outline-none focus:ring-2 ' +
  '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';

function LeafRow({
  leaf,
  label,
  raw,
  overflow,
  onChange,
}: {
  leaf: ExamLeaf;
  label: string;
  raw?: { d: string; w: string };
  overflow: boolean;
  onChange: (leafId: string, field: 'd' | 'w', value: string) => void;
}) {
  const result = raw ? { correct: NUM(raw.d), wrong: NUM(raw.w) } : undefined;
  const tone = overflow
    ? 'border-red-400 bg-red-50 text-red-900 focus:border-red-500 focus:ring-red-500 dark:bg-red-500/10 dark:text-red-200 dark:border-red-500/60'
    : 'border-slate-300 bg-white text-slate-900 focus:border-brand-500 focus:ring-brand-500 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100';

  return (
    <div className="flex items-center gap-2 px-3 py-2">
      <div className="min-w-0 flex-1">
        <span className="block text-sm text-slate-700 truncate dark:text-slate-200">{label}</span>
        <span className="block text-[11px] text-slate-400 dark:text-slate-500">
          {leaf.count} soru
        </span>
      </div>

      <input
        type="text"
        inputMode="numeric"
        value={raw?.d ?? ''}
        onChange={(e) => onChange(leaf.id, 'd', e.target.value)}
        aria-label={`${leaf.name} doğru`}
        placeholder="D"
        className={`${NUM_INPUT} ${tone}`}
      />
      <input
        type="text"
        inputMode="numeric"
        value={raw?.w ?? ''}
        onChange={(e) => onChange(leaf.id, 'w', e.target.value)}
        aria-label={`${leaf.name} yanlış`}
        placeholder="Y"
        className={`${NUM_INPUT} ${tone}`}
      />

      <div className="w-24 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">
        {result ? (
          <>
            <span className={overflow ? 'text-red-600 dark:text-red-400' : ''}>
              {overflow ? 'fazla giriş' : `${blankOf(result, leaf.count)} boş`}
            </span>
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">
              {formatNet(netOf(result))} net
            </span>
          </>
        ) : (
          <span className="text-slate-300 dark:text-slate-600">—</span>
        )}
      </div>
    </div>
  );
}
