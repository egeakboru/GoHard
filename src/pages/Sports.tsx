import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useWorkoutTemplates } from '../hooks/useWorkoutTemplates';
import { useWorkouts } from '../hooks/useWorkouts';
import { useExercises } from '../hooks/useExercises';
import { useCalendarItems } from '../hooks/useCalendarItems';
import { useActiveWorkout } from '../hooks/useActiveWorkout';
import { deleteWorkout, unlinkWorkoutPlan } from '../lib/db';
import { pressable, focusRing, PRIMARY_BTN } from '../lib/ui';
import {
  entriesFromTemplate,
  lastDoneByTemplate,
  lastPerformanceMap,
  withKeys,
} from '../lib/workout';
import ExerciseManagerModal from '../components/sports/ExerciseManagerModal';
import LiveWorkout from '../components/sports/LiveWorkout';
import TemplateCard from '../components/sports/TemplateCard';
import TemplateEditorModal from '../components/sports/TemplateEditorModal';
import WorkoutForm, { type WorkoutDraft } from '../components/sports/WorkoutForm';
import WorkoutHistoryList from '../components/sports/WorkoutHistoryList';
import type { SessionEntry, Workout, WorkoutTemplate } from '../types';

type FormMode = 'review' | 'past' | 'edit';

type View =
  | { type: 'home' }
  | { type: 'form'; mode: FormMode; draft: WorkoutDraft; editingId?: string; nonce: number };

const OUTLINE_BTN =
  `px-4 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 ${pressable} ${focusRing} ` +
  'dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700';

const LINK_BTN =
  `font-medium text-brand-600 hover:underline rounded ${focusRing} dark:text-brand-400`;

/** Geçmiş antrenman için makul başlangıç: bir saat önce, tam saat. */
function defaultPastStart(day?: Date): Date {
  const d = day ? new Date(day) : new Date();
  d.setHours(Math.max(0, new Date().getHours() - 1), 0, 0, 0);
  return d;
}

/**
 * Spor: şablon → antrenman.
 *
 * Sayfanın üç hâli var: ana ekran (şablonlar + geçmiş), canlı antrenman
 * (localStorage'daki taslak varsa) ve antrenman formu (bitirince kontrol,
 * geçmiş ekleme, düzenleme — üçü aynı form).
 */
export default function Sports() {
  const { user } = useAuth();
  const { templates, loading: loadingTemplates } = useWorkoutTemplates();
  const { workouts, loading: loadingWorkouts } = useWorkouts();
  const { exercises: library, custom } = useExercises();
  const { workoutPlans, loading: loadingPlans } = useCalendarItems();
  const live = useActiveWorkout();
  const [params, setParams] = useSearchParams();

  const [view, setView] = useState<View>({ type: 'home' });
  const [templateEditor, setTemplateEditor] = useState<{
    open: boolean;
    editing: WorkoutTemplate | null;
  }>({ open: false, editing: null });
  const [exerciseManagerOpen, setExerciseManagerOpen] = useState(false);

  // Düzenlenen antrenman kendi "son performans" ipucunu göstermesin.
  const editingId = view.type === 'form' ? view.editingId : undefined;
  const lastByExercise = useMemo(
    () => lastPerformanceMap(workouts, editingId),
    [workouts, editingId],
  );
  const lastDone = useMemo(() => lastDoneByTemplate(workouts), [workouts]);

  const toTop = () => window.scrollTo({ top: 0 });

  const startWorkout = (
    template: WorkoutTemplate | null,
    opts?: { planId?: string; name?: string },
  ) => {
    if (live.active) {
      window.alert('Devam eden bir antrenman var. Önce onu bitir ya da iptal et.');
      return;
    }
    live.start({
      name: template?.name ?? opts?.name ?? 'Antrenman',
      templateId: template?.id,
      planId: opts?.planId,
      entries: entriesFromTemplate(template),
    });
    setView({ type: 'home' });
    toTop();
  };

  const openForm = (mode: FormMode, draft: WorkoutDraft, formEditingId?: string) => {
    setView({ type: 'form', mode, draft, editingId: formEditingId, nonce: Date.now() });
    toTop();
  };

  const openPast = (
    template: WorkoutTemplate | null,
    opts?: { planId?: string; name?: string; startedAt?: Date; durationSec?: number },
  ) =>
    openForm('past', {
      name: template?.name ?? opts?.name ?? 'Antrenman',
      templateId: template?.id,
      planId: opts?.planId,
      entryMode: 'manual',
      startedAt: opts?.startedAt ?? defaultPastStart(),
      durationSec: opts?.durationSec ?? 3600,
      entries: entriesFromTemplate(template),
    });

  // "Bitir" doğrudan kaydetmez: geçmiş antrenman formunun aynısı açılır,
  // süre/not kontrol edilir. Taslak kaydedilene kadar silinmez → "Antrenmana dön".
  const finishLive = () => {
    const done = live.finalize();
    if (!done) return;
    openForm('review', {
      name: done.name,
      templateId: done.templateId,
      planId: done.planId,
      entryMode: 'timer',
      startedAt: new Date(done.startedAt),
      durationSec: Math.max(60, Math.round((Date.now() - done.startedAt) / 1000)),
      entries: done.entries,
    });
  };

  const cancelLive = () => {
    if (window.confirm('Antrenman iptal edilsin mi? Girdiğin setler silinir.')) live.clear();
  };

  const editWorkout = (w: Workout) =>
    openForm(
      'edit',
      {
        name: w.name,
        templateId: w.templateId || undefined,
        planId: w.planId || undefined,
        entryMode: w.entryMode,
        startedAt: w.startedAt.toDate(),
        durationSec: w.durationSec,
        entries: withKeys(w.entries ?? []),
        note: w.note ?? '',
      },
      w.id,
    );

  const removeWorkout = async (w: Workout) => {
    if (!user) return;
    if (!window.confirm(`"${w.name}" antrenmanı silinsin mi?`)) return;
    await deleteWorkout(user.uid, w.id);
    if (w.planId) {
      // Takvimdeki plan yeniden "yapılmadı" olur; plan silinmişse sorun değil.
      try {
        await unlinkWorkoutPlan(user.uid, w.planId);
      } catch {
        /* yok say */
      }
    }
  };

  // Takvimden gelen istek: /sports?plan=ID&action=start|log
  useEffect(() => {
    const planId = params.get('plan');
    const action = params.get('action');
    if (!planId || !action || loadingPlans || loadingTemplates) return;
    setParams({}, { replace: true });
    const plan = workoutPlans.find((p) => p.id === planId);
    if (!plan) return;
    // Şablon silinmişse plan adıyla boş antrenman açılır; hareketler ekstra eklenir.
    const template = templates.find((t) => t.id === plan.templateId) ?? null;
    if (action === 'start') {
      startWorkout(template, { planId: plan.id, name: plan.name });
    } else if (action === 'log') {
      openPast(template, {
        planId: plan.id,
        name: plan.name,
        startedAt: plan.allDay ? defaultPastStart(plan.startsAt.toDate()) : plan.startsAt.toDate(),
        durationSec: plan.allDay
          ? 3600
          : Math.max(60, Math.round((plan.endsAt.toMillis() - plan.startsAt.toMillis()) / 1000)),
      });
    }
    // startWorkout/openPast her render yeniden oluşuyor; istek yalnızca bir kez işlenir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, loadingPlans, loadingTemplates, workoutPlans, templates]);

  if (!user) return null;

  if (view.type === 'form') {
    const mode = view.mode;
    return (
      <div className="max-w-3xl mx-auto px-4 py-6">
        <WorkoutForm
          key={view.nonce}
          mode={mode}
          draft={view.draft}
          editingId={view.editingId}
          library={library}
          lastByExercise={lastByExercise}
          onSaved={() => {
            if (mode === 'review') live.clear();
            setView({ type: 'home' });
            toTop();
          }}
          onCancel={(entries: SessionEntry[]) => {
            // Kontrol ekranında yapılan düzeltmeler canlı antrenmana geri taşınır.
            if (mode === 'review') live.setEntries(entries);
            setView({ type: 'home' });
          }}
        />
      </div>
    );
  }

  if (live.active) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-6">
        <LiveWorkout
          workout={live.active}
          library={library}
          lastByExercise={lastByExercise}
          onEntriesChange={live.setEntries}
          onToggleCardio={live.toggleCardio}
          onFinish={finishLive}
          onCancel={cancelLive}
        />
      </div>
    );
  }

  const loading = loadingTemplates || loadingWorkouts;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-8">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Spor</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExerciseManagerOpen(true)}
            className={OUTLINE_BTN}
          >
            Egzersizler
          </button>
          <button
            type="button"
            onClick={() => setTemplateEditor({ open: true, editing: null })}
            className={PRIMARY_BTN}
          >
            Yeni şablon
          </button>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">Şablonlar</h2>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" role="status" aria-label="Yükleniyor">
            {[0, 1].map((i) => (
              <div key={i} className="h-40 rounded-2xl bg-slate-100 animate-pulse dark:bg-slate-800" />
            ))}
          </div>
        ) : templates.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center dark:bg-slate-800 dark:border-slate-700">
            <p className="font-medium text-slate-800 dark:text-slate-100">
              Önce bir antrenman şablonu oluştur
            </p>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto dark:text-slate-400">
              Ör. "Leg Day": 3 set Squat, 3 set Romanian Deadlift. Sonra tek dokunuşla
              başlatırsın ya da yaptığın bir antrenmanı sonradan eklersin.
            </p>
            <button
              type="button"
              onClick={() => setTemplateEditor({ open: true, editing: null })}
              className={`${PRIMARY_BTN} mt-4`}
            >
              İlk şablonunu oluştur
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((t) => (
              <TemplateCard
                key={t.id}
                template={t}
                lastDoneAt={lastDone[t.id]}
                onStart={() => startWorkout(t)}
                onAddPast={() => openPast(t)}
                onEdit={() => setTemplateEditor({ open: true, editing: t })}
              />
            ))}
          </div>
        )}

        {!loading && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Şablonsuz:{' '}
            <button type="button" onClick={() => startWorkout(null)} className={LINK_BTN}>
              boş antrenman başlat
            </button>
            {' · '}
            <button type="button" onClick={() => openPast(null)} className={LINK_BTN}>
              geçmiş antrenman ekle
            </button>
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">Geçmiş antrenmanlar</h2>
        <div className="bg-white border border-slate-200 rounded-2xl px-4 dark:bg-slate-800 dark:border-slate-700">
          {loadingWorkouts ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">Yükleniyor…</p>
          ) : (
            <WorkoutHistoryList workouts={workouts} onEdit={editWorkout} onDelete={removeWorkout} />
          )}
        </div>
      </section>

      <TemplateEditorModal
        open={templateEditor.open}
        editing={templateEditor.editing}
        library={library}
        onClose={() => setTemplateEditor({ open: false, editing: null })}
      />

      <ExerciseManagerModal
        open={exerciseManagerOpen}
        custom={custom}
        onClose={() => setExerciseManagerOpen(false)}
      />
    </div>
  );
}
