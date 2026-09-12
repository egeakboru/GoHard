import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { useSources } from '../../hooks/useSources';
import { useSubjects } from '../../hooks/useSubjects';
import { useTutors } from '../../hooks/useTutors';
import { useStatsSettings } from '../../hooks/useStatsSettings';
import {
  addSource,
  addSubject,
  addTutor,
  deleteSource,
  deleteSubject,
  deleteTutor,
  setStatsSettings,
  updateSubjectColor,
  updateTutorColor,
} from '../../lib/db';
import ColorPicker from '../ColorPicker';
import { buildSubjectColorMap, paletteAt } from '../../lib/colors';
import {
  CARD,
  PRIMARY_BTN,
  focusRing,
  focusRingNeutral,
  inputBase,
  pressable,
} from '../../lib/ui';
import type { Source, StatsSettings } from '../../types';

// Kart (slate-800) üstündeki öğelerde odak halkasının boşluğu kartın rengini alır.
const onCard = 'dark:focus-visible:ring-offset-slate-800';

const deleteBtn =
  `grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-50 ` +
  `${pressable} ${focusRingNeutral} ${onCard} dark:hover:bg-red-500/10`;

const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('tr-TR') === b.trim().toLocaleLowerCase('tr-TR');

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Bir hata oluştu');

/**
 * Yönet > Dersler ve kaynaklar. Kaynaklar ayrı bir listede değil, bağlı olduğu
 * dersin altında çip olarak durur: hangi kitabın hangi derse ait olduğu
 * "· Matematik" ekini okumadan görünür. Hocalar geniş ekranda yan sütunda.
 */
export default function LibrarySection() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <SubjectsPanel />
      <div className="space-y-6">
        <TutorsPanel />
        <StatsDisplayPanel />
      </div>
    </div>
  );
}

function SubjectsPanel() {
  const { user } = useAuth();
  const { subjects, loading } = useSubjects();
  const { sources } = useSources();

  const [name, setName] = useState('');
  // null: renk seçilmedi, paletten sıradaki renk önerilir.
  const [color, setColor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const colorMap = useMemo(() => buildSubjectColorMap(subjects), [subjects]);

  // Dersi olmayan ya da dersi silinmiş kaynaklar "Genel kaynaklar"da toplanır.
  const { bySubject, general } = useMemo(() => {
    const known = new Set(subjects.map((s) => s.id));
    const grouped: Record<string, Source[]> = {};
    const loose: Source[] = [];
    for (const source of sources) {
      if (source.subjectId && known.has(source.subjectId)) {
        (grouped[source.subjectId] ??= []).push(source);
      } else {
        loose.push(source);
      }
    }
    return { bySubject: grouped, general: loose };
  }, [subjects, sources]);

  if (!user) return null;
  const uid = user.uid;
  const newColor = color ?? paletteAt(subjects.length);

  const onAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (subjects.some((s) => sameName(s.name, trimmed))) {
      setError(`"${trimmed}" zaten ekli.`);
      return;
    }
    try {
      await addSubject(uid, trimmed, newColor);
      setName('');
      setColor(null);
      setError(null);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const onChangeColor = async (id: string, next: string) => {
    try {
      await updateSubjectColor(uid, id, next);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const onDeleteSubject = async (id: string, subjectName: string) => {
    const count = bySubject[id]?.length ?? 0;
    const extra = count > 0 ? ` Bağlı ${count} kaynak "Genel kaynaklar" altında kalır.` : '';
    if (!confirm(`"${subjectName}" dersini silmek istiyor musun? Kayıtlı oturumlar etkilenmez.${extra}`)) {
      return;
    }
    try {
      await deleteSubject(uid, id);
    } catch (err) {
      setError(errorText(err));
    }
  };

  /** Hata varsa mesajını döner; satır içi alan onu kendi altında gösterir. */
  const onAddSource = async (
    subjectId: string | undefined,
    group: Source[],
    sourceName: string,
  ): Promise<string | null> => {
    if (group.some((s) => sameName(s.name, sourceName))) return `"${sourceName}" burada zaten var.`;
    try {
      await addSource(uid, sourceName, subjectId);
      return null;
    } catch (err) {
      return errorText(err);
    }
  };

  const onDeleteSource = async (source: Source) => {
    if (!confirm(`"${source.name}" kaynağını silmek istiyor musun?`)) return;
    try {
      await deleteSource(uid, source.id);
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <section aria-labelledby="dersler-baslik" className={CARD}>
      <div className="p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="dersler-baslik" className="text-lg font-semibold dark:text-slate-100">
            Dersler ve kaynaklar
          </h2>
          {subjects.length > 0 && (
            <span className="text-sm tabular-nums text-slate-500 dark:text-slate-400">
              {subjects.length} ders · {sources.length} kaynak
            </span>
          )}
        </div>

        <form onSubmit={onAddSubject} className="mt-4 flex items-center gap-2">
          <ColorPicker value={newColor} onChange={setColor} label="Yeni dersin rengi" />
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Yeni ders, ör. Matematik"
            aria-label="Ders adı"
            className={`${inputBase} min-w-0 flex-1`}
          />
          <button type="submit" disabled={!name.trim()} className={`${PRIMARY_BTN} shrink-0`}>
            Ders ekle
          </button>
        </form>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>

      {loading ? (
        <div
          className="space-y-3 border-t border-slate-100 p-5 sm:p-6 dark:border-slate-700"
          aria-busy="true"
          aria-label="Yükleniyor"
        >
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse dark:bg-slate-700/50" />
          ))}
        </div>
      ) : subjects.length === 0 && general.length === 0 ? (
        <div className="border-t border-slate-100 px-5 py-10 text-center sm:px-6 dark:border-slate-700">
          <p className="font-medium text-slate-700 dark:text-slate-200">Henüz ders yok</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Çalıştığın dersleri yukarıdan ekle. Sonra her dersin altına kitap, yayın ya da
            kanal gibi kaynaklarını bağlarsın.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-700 dark:border-slate-700">
          {subjects.map((subject) => {
            const group = bySubject[subject.id] ?? [];
            return (
              <li key={subject.id} className="px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <ColorPicker
                    size="sm"
                    value={colorMap[subject.id]}
                    onChange={(next) => void onChangeColor(subject.id, next)}
                    label={`${subject.name} rengini değiştir`}
                  />
                  <h3 className="min-w-0 flex-1 truncate font-medium text-slate-900 dark:text-slate-100">
                    {subject.name}
                  </h3>
                  <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {group.length > 0 ? `${group.length} kaynak` : 'kaynak yok'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onDeleteSubject(subject.id, subject.name)}
                    aria-label={`${subject.name} dersini sil`}
                    title="Dersi sil"
                    className={deleteBtn}
                  >
                    🗑
                  </button>
                </div>
                <SourceChips
                  sources={group}
                  onDelete={(s) => void onDeleteSource(s)}
                  onAdd={(n) => onAddSource(subject.id, group, n)}
                  addLabel={`${subject.name} dersine kaynak ekle`}
                />
              </li>
            );
          })}

          <li className="px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="h-6 w-6 shrink-0 rounded-full border-2 border-dashed border-slate-300 dark:border-slate-600"
              />
              <h3 className="min-w-0 flex-1 truncate font-medium text-slate-700 dark:text-slate-200">
                Genel kaynaklar
              </h3>
              <span className="hidden shrink-0 text-xs text-slate-500 sm:inline dark:text-slate-400">
                tek bir derse ait olmayanlar
              </span>
            </div>
            <SourceChips
              sources={general}
              onDelete={(s) => void onDeleteSource(s)}
              onAdd={(n) => onAddSource(undefined, general, n)}
              addLabel="Genel kaynak ekle"
            />
          </li>
        </ul>
      )}
    </section>
  );
}

// Çipler ders adının hizasından başlar: 24px renk + 12px aralık = pl-9.
function SourceChips({
  sources,
  onDelete,
  onAdd,
  addLabel,
}: {
  sources: Source[];
  onDelete: (source: Source) => void;
  onAdd: (name: string) => Promise<string | null>;
  addLabel: string;
}) {
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-9">
      {sources.map((source) => (
        <span
          key={source.id}
          className="inline-flex max-w-full items-center gap-0.5 rounded-full border border-slate-200 bg-slate-50 py-0.5 pl-3 pr-0.5 text-sm text-slate-700 dark:border-slate-600 dark:bg-slate-700/50 dark:text-slate-200"
        >
          <span className="truncate">{source.name}</span>
          <button
            type="button"
            onClick={() => onDelete(source)}
            aria-label={`${source.name} kaynağını sil`}
            title="Kaynağı sil"
            className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 ${pressable} ${focusRingNeutral} ${onCard} dark:hover:bg-slate-600 dark:hover:text-slate-100`}
          >
            <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" aria-hidden="true">
              <path
                d="M3 3l6 6M9 3l-6 6"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </span>
      ))}
      <AddSourceInline onAdd={onAdd} label={addLabel} />
    </div>
  );
}

/** "+ Kaynak" çipi; dokununca yerinde küçük bir alana dönüşür. */
function AddSourceInline({
  onAdd,
  label,
}: {
  onAdd: (name: string) => Promise<string | null>;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const close = () => {
    setOpen(false);
    setValue('');
    setError(null);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        className={`inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-3 py-1 text-sm text-slate-500 transition-[transform,color,border-color] duration-150 ease-out-quart active:scale-[0.98] hover:border-brand-400 hover:text-brand-600 ${focusRing} ${onCard} dark:border-slate-600 dark:text-slate-400 dark:hover:border-brand-400 dark:hover:text-brand-300`}
      >
        <span aria-hidden="true" className="text-base leading-none">
          +
        </span>
        Kaynak
      </button>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    const problem = await onAdd(trimmed);
    setBusy(false);
    if (problem) {
      setError(problem);
      return;
    }
    // Alan açık kalır: arka arkaya birkaç kaynak eklenebilir.
    setValue('');
    setError(null);
    inputRef.current?.focus();
  };

  return (
    <form onSubmit={submit} className="inline-flex flex-wrap items-center gap-1.5">
      <input
        ref={inputRef}
        autoFocus
        type="text"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') close();
        }}
        onBlur={(e) => {
          // Boş bırakılıp dışarı çıkılınca kapanır; formun kendi düğmelerine geçerken kapanmaz.
          const next = e.relatedTarget as Node | null;
          if (!value.trim() && !e.currentTarget.form?.contains(next)) close();
        }}
        placeholder="Kaynak adı"
        aria-label={label}
        aria-invalid={!!error}
        className="w-44 rounded-full border border-slate-300 bg-white px-3 py-1 text-sm text-slate-900 transition-[border-color,box-shadow] duration-150 ease-out-quart focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400"
      />
      <button
        type="submit"
        disabled={!value.trim() || busy}
        className={`rounded-full bg-brand-600 px-3 py-1 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50 disabled:hover:bg-brand-600 ${pressable} ${focusRing} ${onCard}`}
      >
        Ekle
      </button>
      <button
        type="button"
        onClick={close}
        className={`rounded-full px-2 py-1 text-sm text-slate-500 hover:text-slate-800 ${pressable} ${focusRingNeutral} ${onCard} dark:text-slate-400 dark:hover:text-slate-200`}
      >
        Vazgeç
      </button>
      {error && (
        <p role="alert" className="w-full text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}

function TutorsPanel() {
  const { user } = useAuth();
  const { tutors } = useTutors();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;
  const uid = user.uid;
  const newColor = color ?? paletteAt(tutors.length);

  const onAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (tutors.some((t) => sameName(t.name, trimmed))) {
      setError(`"${trimmed}" zaten ekli.`);
      return;
    }
    try {
      await addTutor(uid, trimmed, newColor);
      setName('');
      setColor(null);
      setError(null);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const onChangeColor = async (id: string, next: string) => {
    try {
      await updateTutorColor(uid, id, next);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const onDelete = async (id: string, tutorName: string) => {
    if (!confirm(`"${tutorName}" hocasını silmek istiyor musun? (Kayıtlı oturumlar etkilenmez.)`)) return;
    try {
      await deleteTutor(uid, id);
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <section aria-labelledby="hocalar-baslik" className={`${CARD} p-5 sm:p-6`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="hocalar-baslik" className="text-lg font-semibold dark:text-slate-100">
          Hocalar
        </h2>
        {tutors.length > 0 && (
          <span className="text-sm tabular-nums text-slate-500 dark:text-slate-400">
            {tutors.length}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Ders dinlemede yer olarak "Özel ders" seçilince çıkar.
      </p>

      <form onSubmit={onAdd} className="mt-4 flex items-center gap-2">
        <ColorPicker value={newColor} onChange={setColor} label="Yeni hocanın rengi" />
        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="ör. Ahmet Hoca"
          aria-label="Hoca adı"
          className={`${inputBase} min-w-0 flex-1`}
        />
        <button type="submit" disabled={!name.trim()} className={`${PRIMARY_BTN} shrink-0`}>
          Ekle
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {tutors.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Henüz hoca eklenmedi.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-700">
          {tutors.map((t, idx) => (
            <li key={t.id} className="flex items-center gap-3 py-2">
              <ColorPicker
                size="sm"
                value={t.color || paletteAt(idx)}
                onChange={(next) => void onChangeColor(t.id, next)}
                label={`${t.name} rengini değiştir`}
              />
              <span className="min-w-0 flex-1 truncate text-slate-800 dark:text-slate-200">
                {t.name}
              </span>
              <button
                type="button"
                onClick={() => void onDelete(t.id, t.name)}
                aria-label={`${t.name} hocasını sil`}
                title="Hocayı sil"
                className={deleteBtn}
              >
                🗑
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Okul ve dershane ders süresi ile istatistik renkleri. Renk seçilince hemen,
 * süre alanından çıkınca (ya da Enter'da) kaydedilir.
 */
function StatsDisplayPanel() {
  const { user } = useAuth();
  const { settings } = useStatsSettings();
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;
  const uid = user.uid;

  const save = async (patch: Partial<StatsSettings>) => {
    try {
      await setStatsSettings(uid, patch);
      setError(null);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const rows = [
    {
      key: 'school',
      label: 'Okul',
      color: settings.schoolColor,
      minutes: settings.schoolLessonMin,
      onColor: (c: string) => save({ schoolColor: c }),
      onMinutes: (m: number) => save({ schoolLessonMin: m }),
    },
    {
      key: 'course',
      label: 'Dershane',
      color: settings.courseColor,
      minutes: settings.courseLessonMin,
      onColor: (c: string) => save({ courseColor: c }),
      onMinutes: (m: number) => save({ courseLessonMin: m }),
    },
  ];

  return (
    <section aria-labelledby="dinleme-baslik" className={`${CARD} p-5 sm:p-6`}>
      <h2 id="dinleme-baslik" className="text-lg font-semibold dark:text-slate-100">
        Okul, dershane ve deneme
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Ders süresi ders sayısıyla çarpılır; renkler saat grafiğinde kullanılır.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-700">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center gap-3 py-2">
            <ColorPicker
              size="sm"
              value={row.color}
              onChange={(c) => void row.onColor(c)}
              label={`${row.label} rengi`}
            />
            <span className="min-w-0 flex-1 text-slate-800 dark:text-slate-200">{row.label}</span>
            <LessonMinutesInput
              value={row.minutes}
              label={`${row.label} ders süresi (dakika)`}
              onCommit={(m) => void row.onMinutes(m)}
            />
          </li>
        ))}
        <li className="flex items-center gap-3 py-2">
          <ColorPicker
            size="sm"
            value={settings.examColor}
            onChange={(c) => void save({ examColor: c })}
            label="Deneme rengi"
          />
          <span className="min-w-0 flex-1 text-slate-800 dark:text-slate-200">Deneme</span>
          <span className="text-xs text-slate-500 dark:text-slate-400">grafik rengi</span>
        </li>
      </ul>
    </section>
  );
}

function LessonMinutesInput({
  value,
  label,
  onCommit,
}: {
  value: number;
  label: string;
  onCommit: (minutes: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const n = Math.round(Number(draft));
    if (!Number.isFinite(n) || n < 10 || n > 120) {
      setDraft(String(value));
      return;
    }
    if (n !== value) onCommit(n);
  };

  return (
    <label className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
      <input
        type="text"
        inputMode="numeric"
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
        }}
        aria-label={label}
        className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-sm tabular-nums text-slate-900 transition-[border-color,box-shadow] duration-150 ease-out-quart focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
      />
      dk
    </label>
  );
}
