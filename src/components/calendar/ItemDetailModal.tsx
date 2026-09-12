import { useMemo } from 'react';
import { useAuth } from '../../auth/AuthContext';
import {
  deleteCalendarItem,
  setActivityPlanCompletion,
  setStudyPlanCompletion,
  setTaskCompleted,
  setWorkoutPlanCompletion,
  unlinkActivityPlan,
  unlinkWorkoutPlan,
} from '../../lib/db';
import { formatDayHeader, formatTimeOfDay } from '../../lib/calendar';
import { colorForSubject } from '../../lib/colors';
import { activityColor, formatAggregate } from '../../lib/activities';
import { WORKOUT_COLOR, formatItemTarget } from '../../lib/workout';
import { filterTreeBySelection } from './optionUtils';
import { useModalMount } from './useModalMount';
import { inputBase } from '../../lib/ui';
import {
  COMPLETION_STEPS,
  SESSION_TYPE_LABEL,
  isQuestionTopic,
  ACTIVITY_CATEGORY_LABEL,
} from '../../types';
import type {
  Activity,
  CalendarActivityPlan,
  CalendarItem,
  CalendarOption,
  CalendarStudyPlan,
  CalendarWorkoutPlan,
  EventTemplate,
  Source,
  Subject,
  WorkoutTemplate,
} from '../../types';

const PRIMARY_BTN =
  'bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm font-medium ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'active:scale-[0.98] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:focus-visible:ring-offset-slate-800';

const DANGER_BTN =
  'px-4 py-2 rounded-lg text-sm text-red-600 ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'hover:bg-red-50 active:scale-[0.98] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 ' +
  'dark:text-red-400 dark:hover:bg-red-500/10 dark:focus-visible:ring-offset-slate-800';

const CLOSE_BTN =
  'text-slate-500 hover:text-slate-700 transition-colors duration-150 rounded ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:text-slate-400 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-800';

const OUTLINE_BTN =
  'px-4 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'hover:bg-slate-50 active:scale-[0.98] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800';

const LINK_BTN =
  'text-xs text-brand-600 hover:underline ' +
  'transition-colors duration-150 rounded px-1 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:text-brand-300 dark:focus-visible:ring-offset-slate-800';

interface Props {
  item: CalendarItem;
  templatesById: Record<string, EventTemplate>;
  subjects: Subject[];
  sources: Source[];
  activities: Activity[];
  workoutTemplates: WorkoutTemplate[];
  onClose: () => void;
  onEdit: (item: CalendarItem) => void;
  onEditTemplate?: (template: EventTemplate) => void;
  /** "Yaptım" → aktivite kayıt formunu plandan doldurarak açar. */
  onLogActivity?: (plan: CalendarActivityPlan) => void;
  /** Antrenman planı: Spor sayfasında canlı antrenmanı başlatır. */
  onStartWorkout?: (plan: CalendarWorkoutPlan) => void;
  /** Antrenman planı: geçmiş antrenman formunu plandan doldurarak açar. */
  onLogWorkout?: (plan: CalendarWorkoutPlan) => void;
}

export default function ItemDetailModal({
  item,
  templatesById,
  subjects,
  sources,
  activities,
  workoutTemplates,
  onClose,
  onEdit,
  onEditTemplate,
  onLogActivity,
  onStartWorkout,
  onLogWorkout,
}: Props) {
  const { user } = useAuth();
  const mounted = useModalMount(true);

  const subjectsById = useMemo(() => {
    const m: Record<string, Subject> = {};
    subjects.forEach((s) => (m[s.id] = s));
    return m;
  }, [subjects]);
  const sourcesById = useMemo(() => {
    const m: Record<string, Source> = {};
    sources.forEach((s) => (m[s.id] = s));
    return m;
  }, [sources]);

  const activitiesById = useMemo(() => {
    const m: Record<string, Activity> = {};
    activities.forEach((a) => (m[a.id] = a));
    return m;
  }, [activities]);

  const template =
    item.kind === 'event' && item.templateId ? templatesById[item.templateId] : undefined;
  const planSubject = item.kind === 'studyPlan' ? subjectsById[item.subjectId] : undefined;
  const planActivity =
    item.kind === 'activityPlan' ? activitiesById[item.activityId] : undefined;
  const planTemplate =
    item.kind === 'workoutPlan'
      ? workoutTemplates.find((t) => t.id === item.templateId)
      : undefined;

  // Dört tür oldu; iç içe üçlü koşul yerine tek switch daha okunur.
  const { displayTitle, displayColor, kindLabel } = (() => {
    switch (item.kind) {
      case 'event':
        return {
          displayTitle: template?.name ?? item.title ?? 'Etkinlik',
          displayColor: item.color || template?.color || '#3b7dff',
          kindLabel: 'Etkinlik',
        };
      case 'task':
        return {
          displayTitle: item.title,
          displayColor: item.color ?? '#3b7dff',
          kindLabel: 'Görev',
        };
      case 'activityPlan':
        return {
          displayTitle: planActivity?.name ?? 'Silinmiş aktivite',
          displayColor: item.color || activityColor(planActivity),
          // Rozet planın hangi sayfaya ait olduğunu söyler: Spor mu, Hobi mi.
          kindLabel: planActivity
            ? ACTIVITY_CATEGORY_LABEL[planActivity.category]
            : 'Aktivite',
        };
      case 'workoutPlan':
        return {
          displayTitle: planTemplate?.name ?? item.name,
          displayColor: item.color || WORKOUT_COLOR,
          kindLabel: 'Antrenman',
        };
      default:
        return {
          displayTitle: planSubject?.name ?? 'Bilinmeyen ders',
          displayColor: item.color || colorForSubject(planSubject),
          kindLabel: 'Ders Programı',
        };
    }
  })();

  const onDelete = async () => {
    if (!user) return;
    if (!confirm(`"${displayTitle}" silinsin mi?`)) return;
    await deleteCalendarItem(user.uid, item.id);
    onClose();
  };

  const onToggleComplete = async () => {
    if (!user || item.kind !== 'task') return;
    await setTaskCompleted(user.uid, item.id, !item.completed);
  };

  return (
    <div
      className={
        'fixed inset-0 z-30 bg-black/40 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto ' +
        'transition-opacity duration-150 ease-out-quart ' +
        (mounted ? 'opacity-100' : 'opacity-0')
      }
      onClick={onClose}
    >
      <div
        className={
          'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-xl my-4 max-h-[90vh] flex flex-col origin-center ' +
          'transition-[transform,opacity] duration-200 ease-out-quart ' +
          (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="shrink-0 w-3 h-3 rounded-full"
              style={{ backgroundColor: displayColor }}
            />
            <h2 className="text-lg font-semibold dark:text-slate-100 truncate">
              {displayTitle}
            </h2>
            <span className="shrink-0 text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {kindLabel}
            </span>
          </div>
          <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
            ✕
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {item.kind === 'event' ? (
            <EventDetailBody
              item={item}
              template={template}
              onEditTemplate={onEditTemplate}
            />
          ) : item.kind === 'studyPlan' ? (
            <StudyPlanDetailBody
              item={item}
              subjectsById={subjectsById}
              sourcesById={sourcesById}
            />
          ) : item.kind === 'activityPlan' ? (
            <ActivityPlanDetailBody
              item={item}
              activity={planActivity}
              onLogActivity={onLogActivity}
            />
          ) : item.kind === 'workoutPlan' ? (
            <WorkoutPlanDetailBody
              item={item}
              template={planTemplate}
              onStart={onStartWorkout}
              onLog={onLogWorkout}
            />
          ) : (
            <TaskDetailBody item={item} onToggleComplete={onToggleComplete} />
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-200 dark:border-slate-700">
          <button type="button" onClick={onDelete} className={DANGER_BTN}>
            Sil
          </button>
          <button type="button" onClick={() => onEdit(item)} className={PRIMARY_BTN}>
            Düzenle
          </button>
        </div>
      </div>
    </div>
  );
}

interface EventBodyProps {
  item: Extract<CalendarItem, { kind: 'event' }>;
  template?: EventTemplate;
  onEditTemplate?: (template: EventTemplate) => void;
}

function EventDetailBody({ item, template, onEditTemplate }: EventBodyProps) {
  const start = item.startsAt.toDate();
  const end = item.endsAt.toDate();
  const selectedSet = new Set(item.selectedOptionIds ?? []);

  return (
    <>
      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Zaman</p>
        {item.allDay ? (
          <p className="text-sm dark:text-slate-200">
            {formatDayHeader(start)}
            {start.toDateString() !== end.toDateString() && ` - ${formatDayHeader(end)}`}
            <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">(Tüm gün)</span>
          </p>
        ) : (
          <p className="text-sm dark:text-slate-200">
            {formatDayHeader(start)} · {formatTimeOfDay(start)} - {formatTimeOfDay(end)}
          </p>
        )}
      </div>

      {item.note && (
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Not</p>
          <p className="text-sm text-slate-700 whitespace-pre-wrap dark:text-slate-200">
            {item.note}
          </p>
        </div>
      )}

      {item.templateId && !template ? (
        <p className="text-sm text-amber-600 dark:text-amber-400">
          Bu etkinliğin şablonu silinmiş. Düzenleyerek yeni bir şablon atayabilirsin.
        </p>
      ) : template ? (
        <SelectedOptions
          template={template}
          selectedSet={selectedSet}
          onEditTemplate={onEditTemplate}
        />
      ) : null}
    </>
  );
}

interface SelectedOptionsProps {
  template: EventTemplate;
  selectedSet: Set<string>;
  onEditTemplate?: (template: EventTemplate) => void;
}

function SelectedOptions({ template, selectedSet, onEditTemplate }: SelectedOptionsProps) {
  const features = template.features ?? [];
  const hasAnySelection = selectedSet.size > 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Seçilen Özellikler
        </p>
        {onEditTemplate && (
          <button
            type="button"
            onClick={() => onEditTemplate(template)}
            className={LINK_BTN}
          >
            Şablonu düzenle
          </button>
        )}
      </div>

      {features.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Şablonda özellik tanımlı değil.
        </p>
      ) : !hasAnySelection ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Bu etkinlikte hiçbir seçenek işaretlenmemiş.
        </p>
      ) : (
        <div className="space-y-3">
          {features.map((f) => {
            const filtered = filterTreeBySelection(f.options, selectedSet);
            if (filtered.length === 0) return null;
            return (
              <div
                key={f.id}
                className="bg-slate-50 border border-slate-200 rounded-lg p-3 dark:bg-slate-900/40 dark:border-slate-700"
              >
                <p className="font-medium text-sm mb-2 dark:text-slate-100">{f.name}</p>
                <OptionsTreeView options={filtered} selectedSet={selectedSet} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function OptionsTreeView({
  options,
  selectedSet,
}: {
  options: CalendarOption[];
  selectedSet: Set<string>;
}) {
  return (
    <ul className="space-y-1 text-sm">
      {options.map((o) => (
        <OptionView key={o.id} option={o} selectedSet={selectedSet} />
      ))}
    </ul>
  );
}

function OptionView({
  option,
  selectedSet,
}: {
  option: CalendarOption;
  selectedSet: Set<string>;
}) {
  const children = option.options ?? [];
  const isSelected = selectedSet.has(option.id);
  return (
    <li>
      <div className="flex items-center gap-2 dark:text-slate-200">
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            isSelected ? 'bg-brand-500' : 'bg-slate-300 dark:bg-slate-600'
          }`}
        />
        <span className={isSelected ? 'font-medium' : 'text-slate-500 dark:text-slate-400'}>
          {option.label}
        </span>
      </div>
      {children.length > 0 && (
        <ul className="ml-3 mt-1 space-y-1 border-l border-slate-200 pl-3 dark:border-slate-700">
          {children.map((c) => (
            <OptionView key={c.id} option={c} selectedSet={selectedSet} />
          ))}
        </ul>
      )}
    </li>
  );
}

interface TaskBodyProps {
  item: Extract<CalendarItem, { kind: 'task' }>;
  onToggleComplete: () => void;
}

function TaskDetailBody({ item, onToggleComplete }: TaskBodyProps) {
  const due = item.dueAt.toDate();
  const hasTime = !(due.getHours() === 0 && due.getMinutes() === 0);

  return (
    <>
      <label className="flex items-center gap-2 text-sm dark:text-slate-200">
        <input
          type="checkbox"
          checked={item.completed}
          onChange={onToggleComplete}
          className="rounded border-slate-300"
        />
        <span className={item.completed ? 'line-through text-slate-500 dark:text-slate-400' : ''}>
          {item.completed ? 'Tamamlandı' : 'Tamamla'}
        </span>
      </label>

      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Son tarih</p>
        <p className="text-sm dark:text-slate-200">
          {formatDayHeader(due)}
          {hasTime && ` · ${formatTimeOfDay(due)}`}
        </p>
      </div>

      {item.note && (
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Not</p>
          <p className="text-sm text-slate-700 whitespace-pre-wrap dark:text-slate-200">
            {item.note}
          </p>
        </div>
      )}
    </>
  );
}

interface StudyPlanBodyProps {
  item: CalendarStudyPlan;
  subjectsById: Record<string, Subject>;
  sourcesById: Record<string, Source>;
}

function StudyPlanDetailBody({ item, subjectsById, sourcesById }: StudyPlanBodyProps) {
  const { user } = useAuth();
  const start = item.startsAt.toDate();
  const end = item.endsAt.toDate();
  const subject = subjectsById[item.subjectId];
  const source = sourcesById[item.sourceId];
  const topicSource = item.topicSourceId ? sourcesById[item.topicSourceId] : undefined;
  const combined = isQuestionTopic(item.type);
  const completion = item.completion ?? 0;

  const onChangeCompletion = async (v: number) => {
    if (!user) return;
    await setStudyPlanCompletion(user.uid, item.id, v);
  };

  return (
    <>
      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Zaman</p>
        {item.allDay ? (
          <p className="text-sm dark:text-slate-200">
            {formatDayHeader(start)}
            {start.toDateString() !== end.toDateString() && ` - ${formatDayHeader(end)}`}
            <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">(Tüm gün)</span>
          </p>
        ) : (
          <p className="text-sm dark:text-slate-200">
            {formatDayHeader(start)} · {formatTimeOfDay(start)} - {formatTimeOfDay(end)}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <DetailField label="Çalışma türü" value={SESSION_TYPE_LABEL[item.type]} />
        <DetailField label="Ders" value={subject?.name ?? 'Bilinmeyen ders'} />
        <DetailField
          label={combined ? 'Kaynak (Soru)' : 'Kaynak'}
          value={source?.name ?? 'Bilinmeyen kaynak'}
        />
        {combined && (
          <DetailField label="Kaynak (Konu)" value={topicSource?.name ?? 'Bilinmeyen kaynak'} />
        )}
        {item.questionCount != null && (
          <DetailField label="Soru Sayısı" value={String(item.questionCount)} />
        )}
        {item.correctCount != null && (
          <DetailField label="Doğru" value={String(item.correctCount)} />
        )}
      </div>

      {item.note && (
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Not</p>
          <p className="text-sm text-slate-700 whitespace-pre-wrap dark:text-slate-200">
            {item.note}
          </p>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Tamamlanma</p>
          <span className="text-sm font-semibold tabular-nums dark:text-slate-100">
            %{completion}
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden dark:bg-slate-700">
          <div
            className="h-full bg-brand-500 rounded-full transition-[width] duration-200 ease-out-quart"
            style={{ width: `${completion}%` }}
          />
        </div>
        <select
          value={completion}
          onChange={(e) => onChangeCompletion(Number(e.target.value))}
          aria-label="Tamamlanma yüzdesi"
          className={`${inputBase} mt-2 text-sm cursor-pointer`}
        >
          {COMPLETION_STEPS.map((c) => (
            <option key={c} value={c}>
              %{c}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">{label}</p>
      <p className="text-sm dark:text-slate-200 break-words">{value}</p>
    </div>
  );
}

interface ActivityPlanBodyProps {
  item: CalendarActivityPlan;
  activity?: Activity;
  onLogActivity?: (plan: CalendarActivityPlan) => void;
}

function ActivityPlanDetailBody({ item, activity, onLogActivity }: ActivityPlanBodyProps) {
  const { user } = useAuth();
  const start = item.startsAt.toDate();
  const end = item.endsAt.toDate();
  const completion = item.completion ?? 0;
  const linked = !!item.logId;

  const targetRows = (activity?.metrics ?? []).filter(
    (m) => item.targets?.[m.id] !== undefined,
  );

  const onChangeCompletion = async (v: number) => {
    if (!user) return;
    await setActivityPlanCompletion(user.uid, item.id, v);
  };

  const onUnlink = async () => {
    if (!user) return;
    if (!confirm('Bu planın kayıt bağlantısı kaldırılsın mı? Kayıt silinmez.')) return;
    await unlinkActivityPlan(user.uid, item.id);
  };

  return (
    <>
      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Zaman</p>
        {item.allDay ? (
          <p className="text-sm dark:text-slate-200">
            {formatDayHeader(start)}
            {start.toDateString() !== end.toDateString() && ` - ${formatDayHeader(end)}`}
            <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">(Tüm gün)</span>
          </p>
        ) : (
          <p className="text-sm dark:text-slate-200">
            {formatDayHeader(start)} · {formatTimeOfDay(start)} - {formatTimeOfDay(end)}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <DetailField label="Aktivite" value={activity?.name ?? 'Silinmiş aktivite'} />
        {targetRows.map((m) => (
          <DetailField
            key={m.id}
            label={`Hedef · ${m.label}`}
            value={formatAggregate(m, item.targets?.[m.id] ?? null)}
          />
        ))}
      </div>

      {item.note && (
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Not</p>
          <p className="text-sm text-slate-700 whitespace-pre-wrap dark:text-slate-200">
            {item.note}
          </p>
        </div>
      )}

      {/* Plan ↔ kayıt bağı: "planladım" ile "yaptım" arasındaki köprü. */}
      {linked ? (
        <div className="rounded-xl bg-emerald-50 px-3 py-2 flex items-center justify-between gap-3 dark:bg-emerald-500/10">
          <span className="text-sm text-emerald-700 dark:text-emerald-300">
            ✓ Bu plan gerçekleşti ve bir kayda bağlandı.
          </span>
          <button type="button" onClick={onUnlink} className={LINK_BTN}>
            Bağlantıyı kaldır
          </button>
        </div>
      ) : (
        activity &&
        onLogActivity && (
          <button
            type="button"
            onClick={() => onLogActivity(item)}
            className={`${PRIMARY_BTN} w-full`}
          >
            Yaptım, kaydet
          </button>
        )
      )}

      <div>
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Tamamlanma</p>
          <span className="text-sm font-semibold tabular-nums dark:text-slate-100">
            %{completion}
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden dark:bg-slate-700">
          <div
            className="h-full bg-brand-500 rounded-full transition-[width] duration-200 ease-out-quart"
            style={{ width: `${completion}%` }}
          />
        </div>
        {!linked && (
          <select
            value={completion}
            onChange={(e) => onChangeCompletion(Number(e.target.value))}
            aria-label="Tamamlanma yüzdesi"
            className={`${inputBase} mt-2 text-sm cursor-pointer`}
          >
            {COMPLETION_STEPS.map((c) => (
              <option key={c} value={c}>
                %{c}
              </option>
            ))}
          </select>
        )}
      </div>
    </>
  );
}

interface WorkoutPlanBodyProps {
  item: CalendarWorkoutPlan;
  template?: WorkoutTemplate;
  onStart?: (plan: CalendarWorkoutPlan) => void;
  onLog?: (plan: CalendarWorkoutPlan) => void;
}

function WorkoutPlanDetailBody({ item, template, onStart, onLog }: WorkoutPlanBodyProps) {
  const { user } = useAuth();
  const start = item.startsAt.toDate();
  const end = item.endsAt.toDate();
  const completion = item.completion ?? 0;
  const linked = !!item.workoutId;

  const onChangeCompletion = async (v: number) => {
    if (!user) return;
    await setWorkoutPlanCompletion(user.uid, item.id, v);
  };

  const onUnlink = async () => {
    if (!user) return;
    if (!confirm('Bu planın antrenman bağlantısı kaldırılsın mı? Antrenman silinmez.')) return;
    await unlinkWorkoutPlan(user.uid, item.id);
  };

  return (
    <>
      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Zaman</p>
        {item.allDay ? (
          <p className="text-sm dark:text-slate-200">
            {formatDayHeader(start)}
            {start.toDateString() !== end.toDateString() && ` - ${formatDayHeader(end)}`}
            <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">(Tüm gün)</span>
          </p>
        ) : (
          <p className="text-sm dark:text-slate-200">
            {formatDayHeader(start)} · {formatTimeOfDay(start)} - {formatTimeOfDay(end)}
          </p>
        )}
      </div>

      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Hareketler</p>
        {template ? (
          <ul className="text-sm space-y-0.5">
            {template.items.map((it) => (
              <li key={it.exerciseId} className="flex justify-between gap-3 dark:text-slate-200">
                <span className="truncate">{it.name}</span>
                <span className="shrink-0 text-slate-500 tabular-nums dark:text-slate-400">
                  {formatItemTarget(it)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-amber-600 dark:text-amber-400">
            Bu planın şablonu silinmiş. Yine de boş bir antrenman olarak başlatabilirsin.
          </p>
        )}
      </div>

      {item.note && (
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">Not</p>
          <p className="text-sm text-slate-700 whitespace-pre-wrap dark:text-slate-200">
            {item.note}
          </p>
        </div>
      )}

      {/* Plan ↔ antrenman bağı: "planladım" ile "yaptım" arasındaki köprü. */}
      {linked ? (
        <div className="rounded-xl bg-emerald-50 px-3 py-2 flex items-center justify-between gap-3 dark:bg-emerald-500/10">
          <span className="text-sm text-emerald-700 dark:text-emerald-300">
            ✓ Bu antrenman yapıldı ve kaydedildi.
          </span>
          <button type="button" onClick={onUnlink} className={LINK_BTN}>
            Bağlantıyı kaldır
          </button>
        </div>
      ) : (
        (onStart || onLog) && (
          <div className="grid grid-cols-2 gap-2">
            {onStart && (
              <button type="button" onClick={() => onStart(item)} className={PRIMARY_BTN}>
                Antrenmana başla
              </button>
            )}
            {onLog && (
              <button type="button" onClick={() => onLog(item)} className={OUTLINE_BTN}>
                Yaptım, kaydet
              </button>
            )}
          </div>
        )
      )}

      <div>
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Tamamlanma</p>
          <span className="text-sm font-semibold tabular-nums dark:text-slate-100">
            %{linked ? 100 : completion}
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden dark:bg-slate-700">
          <div
            className="h-full bg-brand-500 rounded-full transition-[width] duration-200 ease-out-quart"
            style={{ width: `${linked ? 100 : completion}%` }}
          />
        </div>
        {!linked && (
          <select
            value={completion}
            onChange={(e) => onChangeCompletion(Number(e.target.value))}
            aria-label="Tamamlanma yüzdesi"
            className={`${inputBase} mt-2 text-sm cursor-pointer`}
          >
            {COMPLETION_STEPS.map((c) => (
              <option key={c} value={c}>
                %{c}
              </option>
            ))}
          </select>
        )}
      </div>
    </>
  );
}
