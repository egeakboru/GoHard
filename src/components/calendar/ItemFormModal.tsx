import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import {
  addCalendarActivityPlan,
  addCalendarEvent,
  addCalendarStudyPlan,
  addCalendarTask,
  addCalendarWorkoutPlan,
  updateCalendarActivityPlan,
  updateCalendarEvent,
  updateCalendarStudyPlan,
  updateCalendarTask,
  updateCalendarWorkoutPlan,
} from '../../lib/db';
import { toLocalDateInput } from '../../lib/calendar';
import ColorPicker from '../ColorPicker';
import SubjectSelect from '../SubjectSelect';
import SourceSelect from '../SourceSelect';
import OptionSelectorTree from './OptionSelectorTree';
import TemplateFormModal from './TemplateFormModal';
import { pruneSelectedIds } from './optionUtils';
import { useModalMount } from './useModalMount';
import { inputBase } from '../../lib/ui';
import { unitOf } from '../../lib/activities';
import { WORKOUT_COLOR, templateSummary } from '../../lib/workout';
import {
  COMPLETION_STEPS,
  SESSION_TYPE_LABEL,
  typeHasQuestions,
  isQuestionTopic,
  metricIsNumeric,
  ACTIVITY_CATEGORIES,
  ACTIVITY_CATEGORY_LABEL,
} from '../../types';
import type {
  Activity,
  CalendarItem,
  CalendarItemKind,
  EventTemplate,
  SessionType,
  Source,
  Subject,
  WorkoutTemplate,
} from '../../types';

// Input class'ları paylaşılan token'dan (bkz. lib/ui.ts) — tek kaynak.
const INPUT = inputBase;
const INPUT_DATE = inputBase;

const PRIMARY_BTN =
  'bg-brand-600 hover:bg-brand-700 disabled:opacity-60 disabled:hover:bg-brand-600 ' +
  'text-white px-4 py-2 rounded-lg text-sm font-medium ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'active:scale-[0.98] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:focus-visible:ring-offset-slate-800';

const GHOST_BTN =
  'px-4 py-2 rounded-lg text-sm text-slate-700 ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'hover:bg-slate-100 active:scale-[0.98] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800';

const CLOSE_BTN =
  'text-slate-500 hover:text-slate-700 transition-colors duration-150 rounded ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:text-slate-400 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-800';

const SEGMENT_BTN_ACTIVE =
  'flex-1 py-2 rounded-lg border text-sm font-medium ' +
  'transition-[transform,background-color,color] duration-150 ease-out-quart ' +
  'active:scale-[0.98] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'bg-brand-600 text-white border-brand-600 ' +
  'dark:focus-visible:ring-offset-slate-800';

const SEGMENT_BTN_INACTIVE =
  'flex-1 py-2 rounded-lg border text-sm font-medium ' +
  'transition-[transform,background-color,color] duration-150 ease-out-quart ' +
  'active:scale-[0.98] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 ' +
  'dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600 dark:hover:bg-slate-600 ' +
  'dark:focus-visible:ring-offset-slate-800';

const OUTLINE_SMALL =
  'shrink-0 text-sm text-slate-700 border border-slate-300 px-2.5 rounded-lg ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'hover:bg-slate-50 active:scale-[0.97] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:text-slate-200 dark:border-slate-600 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800';

const PRIMARY_SMALL =
  'shrink-0 text-sm bg-brand-600 hover:bg-brand-700 text-white px-3 rounded-lg ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'active:scale-[0.97] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:focus-visible:ring-offset-slate-800';

interface Props {
  open: boolean;
  initialDate: Date;
  templates: EventTemplate[];
  subjects: Subject[];
  sources: Source[];
  activities: Activity[];
  workoutTemplates: WorkoutTemplate[];
  /** Düzenleme modu için var olan öğe */
  editing?: CalendarItem;
  onClose: () => void;
}

const DEFAULT_COLOR = '#3b7dff';

// Küçük "chip" düğmeler (hızlı tarih + süre seçimi).
const CHIP =
  'shrink-0 px-2.5 py-2 rounded-lg border text-xs font-medium ' +
  'transition-[transform,background-color,color] duration-150 ease-out-quart active:scale-[0.97] ' +
  'border-slate-300 text-slate-700 hover:bg-slate-50 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800';

const CHIP_ACTIVE =
  'shrink-0 px-2.5 py-2 rounded-lg border text-xs font-medium ' +
  'transition-[transform,background-color,color] duration-150 ease-out-quart active:scale-[0.97] ' +
  'border-brand-500 bg-brand-50 text-brand-700 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:border-brand-500 dark:bg-brand-500/20 dark:text-brand-300 dark:focus-visible:ring-offset-slate-800';

// Süre hızlı seçim (dakika).
const DURATION_PRESETS = [30, 45, 60, 90, 120, 180];

const pad2 = (n: number) => String(n).padStart(2, '0');
const toTimeInput = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

function hhmmToMinutes(t: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

function minutesToHHMM(total: number): string {
  const t = ((total % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`;
}

function durationLabelTR(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h} sa ${m} dk`;
  if (h) return `${h} sa`;
  return `${m} dk`;
}

function defaultStartEnd(d: Date): { start: Date; end: Date } {
  const start = new Date(d);
  // Saat zaten verilmişse koru, yoksa 09:00
  if (start.getHours() === 0 && start.getMinutes() === 0) start.setHours(9, 0, 0, 0);
  else start.setSeconds(0, 0);
  const end = new Date(start);
  end.setHours(end.getHours() + 1);
  return { start, end };
}

export default function ItemFormModal({
  open,
  initialDate,
  templates,
  subjects,
  sources,
  activities,
  workoutTemplates,
  editing,
  onClose,
}: Props) {
  const { user } = useAuth();
  const isEdit = !!editing;
  const mounted = useModalMount(open);
  const editingKind: CalendarItemKind | undefined = editing?.kind;

  const [kind, setKind] = useState<CalendarItemKind>(editingKind ?? 'event');

  // --- Etkinlik alanları ---
  const [templateId, setTemplateId] = useState<string>('');
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [allDay, setAllDay] = useState(false);
  const [eventDate, setEventDate] = useState('');
  const [endEventDate, setEndEventDate] = useState('');
  const [startTime, setStartTime] = useState(''); // HH:MM
  const [endTime, setEndTime] = useState(''); // HH:MM
  const [eventColor, setEventColor] = useState<string>(''); // boşsa şablon rengi kullanılır

  // --- Görev alanları ---
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [completed, setCompleted] = useState(false);
  const [taskColor, setTaskColor] = useState(DEFAULT_COLOR);

  // --- Ders Programı alanları ---
  // (zaman + renk + not alanları etkinlikle aynı state'i paylaşır)
  const [spType, setSpType] = useState<SessionType>('question');
  const [spSubjectId, setSpSubjectId] = useState('');
  const [spSourceId, setSpSourceId] = useState('');
  const [spTopicSourceId, setSpTopicSourceId] = useState('');
  const [spQuestionCount, setSpQuestionCount] = useState('');
  const [spCorrectCount, setSpCorrectCount] = useState('');
  const [spCompletion, setSpCompletion] = useState(0);

  // --- Aktivite Planı alanları (spor & hobi) ---
  // Hedefler taslakta string tutulur; sayıya çevirme kaydederken yapılır.
  const [apActivityId, setApActivityId] = useState('');
  const [apTargets, setApTargets] = useState<Record<string, string>>({});
  const [apCompletion, setApCompletion] = useState(0);

  // --- Antrenman Planı alanları (spor) ---
  const [wpTemplateId, setWpTemplateId] = useState('');
  const [wpCompletion, setWpCompletion] = useState(0);

  // --- Ortak ---
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Şablon form modal (inline yeni şablon yarat)
  const [templateFormOpen, setTemplateFormOpen] = useState(false);
  const [templateBeingEdited, setTemplateBeingEdited] = useState<EventTemplate | undefined>(
    undefined,
  );

  // Modal her açıldığında state'i sıfırla / doldur.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    if (editing && editing.kind === 'event') {
      setKind('event');
      setTemplateId(editing.templateId ?? '');
      setTitle(editing.title ?? '');
      setSelectedOptionIds(editing.selectedOptionIds ?? []);
      setAllDay(editing.allDay ?? false);
      const s = editing.startsAt.toDate();
      const e = editing.endsAt.toDate();
      setEventDate(toLocalDateInput(s));
      setEndEventDate(toLocalDateInput(e));
      setStartTime(toTimeInput(s));
      setEndTime(toTimeInput(e));
      setEventColor(editing.color ?? '');
      setNote(editing.note ?? '');
    } else if (editing && editing.kind === 'task') {
      setKind('task');
      setTitle(editing.title);
      setNote(editing.note ?? '');
      setTaskColor(editing.color ?? DEFAULT_COLOR);
      const due = editing.dueAt.toDate();
      setDueDate(toLocalDateInput(due));
      const hours = due.getHours();
      const minutes = due.getMinutes();
      setDueTime(
        hours === 0 && minutes === 0
          ? ''
          : `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
      );
      setCompleted(editing.completed);
    } else if (editing && editing.kind === 'studyPlan') {
      setKind('studyPlan');
      setSpType(editing.type);
      setSpSubjectId(editing.subjectId);
      setSpSourceId(editing.sourceId);
      setSpTopicSourceId(editing.topicSourceId ?? '');
      setSpQuestionCount(editing.questionCount != null ? String(editing.questionCount) : '');
      setSpCorrectCount(editing.correctCount != null ? String(editing.correctCount) : '');
      setSpCompletion(editing.completion ?? 0);
      setAllDay(editing.allDay ?? false);
      const s = editing.startsAt.toDate();
      const e = editing.endsAt.toDate();
      setEventDate(toLocalDateInput(s));
      setEndEventDate(toLocalDateInput(e));
      setStartTime(toTimeInput(s));
      setEndTime(toTimeInput(e));
      setEventColor(editing.color ?? '');
      setNote(editing.note ?? '');
    } else if (editing && editing.kind === 'activityPlan') {
      setKind('activityPlan');
      setApActivityId(editing.activityId);
      setApTargets(
        Object.fromEntries(
          Object.entries(editing.targets ?? {}).map(([k, v]) => [k, String(v)]),
        ),
      );
      setApCompletion(editing.completion ?? 0);
      setAllDay(editing.allDay ?? false);
      {
        const s = editing.startsAt.toDate();
        const e = editing.endsAt.toDate();
        setEventDate(toLocalDateInput(s));
        setEndEventDate(toLocalDateInput(e));
        setStartTime(toTimeInput(s));
        setEndTime(toTimeInput(e));
      }
      setEventColor(editing.color ?? '');
      setNote(editing.note ?? '');
    } else if (editing && editing.kind === 'workoutPlan') {
      setKind('workoutPlan');
      setWpTemplateId(editing.templateId);
      setWpCompletion(editing.completion ?? 0);
      setAllDay(editing.allDay ?? false);
      {
        const s = editing.startsAt.toDate();
        const e = editing.endsAt.toDate();
        setEventDate(toLocalDateInput(s));
        setEndEventDate(toLocalDateInput(e));
        setStartTime(toTimeInput(s));
        setEndTime(toTimeInput(e));
      }
      setEventColor(editing.color ?? '');
      setNote(editing.note ?? '');
    } else {
      // Yeni öğe
      setKind('event');
      setTemplateId(templates[0]?.id ?? '');
      setSelectedOptionIds([]);
      setAllDay(false);
      const { start, end } = defaultStartEnd(initialDate);
      setEventDate(toLocalDateInput(initialDate));
      setEndEventDate(toLocalDateInput(initialDate));
      setStartTime(toTimeInput(start));
      setEndTime(toTimeInput(end));
      setEventColor('');
      setTitle('');
      setNote('');
      setTaskColor(DEFAULT_COLOR);
      setDueDate(toLocalDateInput(initialDate));
      setDueTime('');
      setCompleted(false);
      // Ders programı varsayılanları
      setSpType('question');
      setSpSubjectId('');
      setSpSourceId('');
      setSpTopicSourceId('');
      setSpQuestionCount('');
      setSpCorrectCount('');
      setSpCompletion(0);
      // Aktivite planı varsayılanları
      setApActivityId('');
      setApTargets({});
      setApCompletion(0);
      // Antrenman planı varsayılanları
      setWpTemplateId('');
      setWpCompletion(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, initialDate]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === templateId),
    [templates, templateId],
  );

  // Şablon değişirse seçili option'ları o şablonun ağacında geçerli olanlara süz.
  useEffect(() => {
    if (!selectedTemplate) return;
    setSelectedOptionIds((prev) =>
      pruneSelectedIds(selectedTemplate.features ?? [], prev),
    );
  }, [selectedTemplate]);

  if (!open) return null;

  const openNewTemplate = () => {
    setTemplateBeingEdited(undefined);
    setTemplateFormOpen(true);
  };

  const openEditTemplate = () => {
    if (!selectedTemplate) return;
    setTemplateBeingEdited(selectedTemplate);
    setTemplateFormOpen(true);
  };

  const onTemplateCreated = (id: string) => {
    setTemplateId(id);
    setSelectedOptionIds([]);
  };

  // Etkinlik ve ders programı aynı zaman alanlarını paylaşır.
  const resolveTimes = (): { start: Date; end: Date } => {
    if (allDay) {
      if (!eventDate) throw new Error('Tarih zorunlu.');
      const start = new Date(`${eventDate}T00:00:00`);
      const endDateStr = endEventDate || eventDate;
      const end = new Date(`${endDateStr}T23:59:59`);
      return { start, end };
    }
    if (!eventDate) throw new Error('Tarih zorunlu.');
    if (!startTime || !endTime) throw new Error('Başlangıç ve bitiş saati zorunlu.');
    const start = new Date(`${eventDate}T${startTime}:00`);
    let end = new Date(`${eventDate}T${endTime}:00`);
    // Bitiş, başlangıçtan önce/eşitse gece yarısını geçmiş say → +1 gün.
    if (end.getTime() <= start.getTime()) {
      end = new Date(end.getTime() + 24 * 3600 * 1000);
    }
    return { start, end };
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      if (kind === 'event') {
        const { start, end } = resolveTimes();
        const colorToSave = eventColor || undefined;
        let templateIdToSave = '';
        let titleToSave = '';
        let cleanedIds: string[] = [];
        if (templateId) {
          const tpl = templates.find((t) => t.id === templateId);
          if (!tpl) throw new Error('Şablon bulunamadı.');
          templateIdToSave = templateId;
          cleanedIds = pruneSelectedIds(tpl.features ?? [], selectedOptionIds);
        } else {
          // Tek seferlik (şablonsuz) etkinlik → başlık zorunlu.
          if (!title.trim()) throw new Error('Etkinlik başlığı zorunlu.');
          titleToSave = title.trim();
        }
        if (isEdit && editing) {
          await updateCalendarEvent(user.uid, editing.id, {
            templateId: templateIdToSave,
            title: titleToSave,
            selectedOptionIds: cleanedIds,
            note: note.trim() || undefined,
            startsAt: start,
            endsAt: end,
            allDay,
            color: colorToSave ?? '',
          });
        } else {
          await addCalendarEvent(user.uid, {
            templateId: templateIdToSave || undefined,
            title: titleToSave || undefined,
            selectedOptionIds: cleanedIds,
            note: note.trim() || undefined,
            startsAt: start,
            endsAt: end,
            allDay,
            color: colorToSave,
          });
        }
      } else if (kind === 'studyPlan') {
        if (!spSubjectId) throw new Error('Ders seçimi zorunlu.');
        if (!spSourceId) {
          throw new Error(
            isQuestionTopic(spType) ? 'Soru kaynağı zorunlu.' : 'Kaynak seçimi zorunlu.',
          );
        }
        if (isQuestionTopic(spType) && !spTopicSourceId) {
          throw new Error('Konu kaynağı zorunlu.');
        }
        const isQ = typeHasQuestions(spType);
        const qc = isQ && spQuestionCount ? Number(spQuestionCount) : undefined;
        const cc = isQ && spCorrectCount ? Number(spCorrectCount) : undefined;
        if (qc != null && cc != null && cc > qc) {
          throw new Error('Doğru sayısı, soru sayısından büyük olamaz.');
        }
        const { start, end } = resolveTimes();
        const payload = {
          type: spType,
          subjectId: spSubjectId,
          sourceId: spSourceId,
          topicSourceId: isQuestionTopic(spType) ? spTopicSourceId : undefined,
          questionCount: qc,
          correctCount: cc,
          note: note.trim() || undefined,
          completion: spCompletion,
          startsAt: start,
          endsAt: end,
          allDay,
          color: eventColor || undefined,
        };
        if (isEdit && editing) {
          await updateCalendarStudyPlan(user.uid, editing.id, payload);
        } else {
          await addCalendarStudyPlan(user.uid, payload);
        }
      } else if (kind === 'workoutPlan') {
        const template = workoutTemplates.find((t) => t.id === wpTemplateId);
        // Şablon sonradan silindiyse düzenlenen plan eski adıyla kalabilir.
        const keptName =
          editing?.kind === 'workoutPlan' && editing.templateId === wpTemplateId
            ? editing.name
            : undefined;
        if (!wpTemplateId || (!template && !keptName)) {
          throw new Error('Antrenman şablonu seç.');
        }
        const { start, end } = resolveTimes();
        const payload = {
          templateId: wpTemplateId,
          name: template?.name ?? keptName ?? 'Antrenman',
          note: note.trim() || undefined,
          completion: wpCompletion,
          startsAt: start,
          endsAt: end,
          allDay,
          color: eventColor || undefined,
        };
        if (isEdit && editing) {
          await updateCalendarWorkoutPlan(user.uid, editing.id, payload);
        } else {
          await addCalendarWorkoutPlan(user.uid, payload);
        }
      } else if (kind === 'activityPlan') {
        if (!apActivityId) throw new Error('Aktivite seçimi zorunlu.');
        const activity = activities.find((a) => a.id === apActivityId);
        if (!activity) throw new Error('Aktivite bulunamadı.');

        // Hedefler tümüyle opsiyonel: "Salı 18:00 koşu" da geçerli bir plandır.
        const targets: Record<string, number> = {};
        for (const metric of activity.metrics ?? []) {
          const raw = (apTargets[metric.id] ?? '').trim();
          if (!raw) continue;
          const n = Number(raw.replace(',', '.'));
          if (!Number.isFinite(n)) throw new Error(`"${metric.label}" sayı olmalı.`);
          targets[metric.id] = n;
        }

        const { start, end } = resolveTimes();
        const payload = {
          activityId: apActivityId,
          targets,
          note: note.trim() || undefined,
          completion: apCompletion,
          startsAt: start,
          endsAt: end,
          allDay,
          color: eventColor || undefined,
        };
        if (isEdit && editing) {
          await updateCalendarActivityPlan(user.uid, editing.id, payload);
        } else {
          await addCalendarActivityPlan(user.uid, payload);
        }
      } else {
        if (!title.trim()) throw new Error('Başlık zorunlu.');
        if (!dueDate) throw new Error('Son tarih zorunlu.');
        const due = new Date(
          dueTime ? `${dueDate}T${dueTime}:00` : `${dueDate}T00:00:00`,
        );
        if (isEdit && editing) {
          await updateCalendarTask(user.uid, editing.id, {
            title,
            note: note.trim() || undefined,
            dueAt: due,
            completed,
            color: taskColor,
          });
        } else {
          await addCalendarTask(user.uid, {
            title,
            note: note.trim() || undefined,
            dueAt: due,
            completed,
            color: taskColor,
          });
        }
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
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
            'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl my-4 max-h-[90vh] flex flex-col origin-center ' +
            'transition-[transform,opacity] duration-200 ease-out-quart ' +
            (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
          }
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold dark:text-slate-100">
              {isEdit ? 'Düzenle' : 'Yeni Takvim Öğesi'}
            </h2>
            <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
              ✕
            </button>
          </div>

          <form onSubmit={onSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
            {!isEdit && (
              // Beş tür: mobilde 2 sütun (tek kalan son düğme tam genişlik), geniş ekranda tek sıra.
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
                <button
                  type="button"
                  onClick={() => setKind('event')}
                  aria-pressed={kind === 'event'}
                  className={kind === 'event' ? SEGMENT_BTN_ACTIVE : SEGMENT_BTN_INACTIVE}
                >
                  Etkinlik
                </button>
                <button
                  type="button"
                  onClick={() => setKind('studyPlan')}
                  aria-pressed={kind === 'studyPlan'}
                  className={kind === 'studyPlan' ? SEGMENT_BTN_ACTIVE : SEGMENT_BTN_INACTIVE}
                >
                  Ders Programı
                </button>
                <button
                  type="button"
                  onClick={() => setKind('workoutPlan')}
                  aria-pressed={kind === 'workoutPlan'}
                  className={
                    kind === 'workoutPlan' ? SEGMENT_BTN_ACTIVE : SEGMENT_BTN_INACTIVE
                  }
                >
                  Antrenman
                </button>
                <button
                  type="button"
                  onClick={() => setKind('activityPlan')}
                  aria-pressed={kind === 'activityPlan'}
                  className={
                    kind === 'activityPlan' ? SEGMENT_BTN_ACTIVE : SEGMENT_BTN_INACTIVE
                  }
                >
                  Hobi
                </button>
                <button
                  type="button"
                  onClick={() => setKind('task')}
                  aria-pressed={kind === 'task'}
                  className={kind === 'task' ? SEGMENT_BTN_ACTIVE : SEGMENT_BTN_INACTIVE}
                >
                  Görev
                </button>
              </div>
            )}

            {kind === 'event' ? (
              <EventFields
                templates={templates}
                templateId={templateId}
                setTemplateId={(id) => {
                  setTemplateId(id);
                  setSelectedOptionIds([]);
                }}
                title={title}
                setTitle={setTitle}
                selectedTemplate={selectedTemplate}
                onNewTemplate={openNewTemplate}
                onEditTemplate={openEditTemplate}
                selectedOptionIds={selectedOptionIds}
                setSelectedOptionIds={setSelectedOptionIds}
                allDay={allDay}
                setAllDay={setAllDay}
                eventDate={eventDate}
                setEventDate={setEventDate}
                endEventDate={endEventDate}
                setEndEventDate={setEndEventDate}
                startTime={startTime}
                setStartTime={setStartTime}
                endTime={endTime}
                setEndTime={setEndTime}
                color={eventColor}
                setColor={setEventColor}
              />
            ) : kind === 'studyPlan' ? (
              <StudyPlanFields
                subjects={subjects}
                sources={sources}
                type={spType}
                setType={setSpType}
                subjectId={spSubjectId}
                setSubjectId={setSpSubjectId}
                sourceId={spSourceId}
                setSourceId={setSpSourceId}
                topicSourceId={spTopicSourceId}
                setTopicSourceId={setSpTopicSourceId}
                questionCount={spQuestionCount}
                setQuestionCount={setSpQuestionCount}
                correctCount={spCorrectCount}
                setCorrectCount={setSpCorrectCount}
                completion={spCompletion}
                setCompletion={setSpCompletion}
                allDay={allDay}
                setAllDay={setAllDay}
                eventDate={eventDate}
                setEventDate={setEventDate}
                endEventDate={endEventDate}
                setEndEventDate={setEndEventDate}
                startTime={startTime}
                setStartTime={setStartTime}
                endTime={endTime}
                setEndTime={setEndTime}
                color={eventColor}
                setColor={setEventColor}
              />
            ) : kind === 'workoutPlan' ? (
              <WorkoutPlanFields
                templates={workoutTemplates}
                templateId={wpTemplateId}
                setTemplateId={setWpTemplateId}
                fallbackName={editing?.kind === 'workoutPlan' ? editing.name : undefined}
                completion={wpCompletion}
                setCompletion={setWpCompletion}
                allDay={allDay}
                setAllDay={setAllDay}
                eventDate={eventDate}
                setEventDate={setEventDate}
                endEventDate={endEventDate}
                setEndEventDate={setEndEventDate}
                startTime={startTime}
                setStartTime={setStartTime}
                endTime={endTime}
                setEndTime={setEndTime}
                color={eventColor}
                setColor={setEventColor}
              />
            ) : kind === 'activityPlan' ? (
              <ActivityPlanFields
                activities={activities}
                activityId={apActivityId}
                setActivityId={(id) => {
                  setApActivityId(id);
                  // Metrik kimlikleri aktiviteye özel → aktivite değişince
                  // eski hedefler anlamsız kalır.
                  setApTargets({});
                }}
                targets={apTargets}
                setTargets={setApTargets}
                completion={apCompletion}
                setCompletion={setApCompletion}
                allDay={allDay}
                setAllDay={setAllDay}
                eventDate={eventDate}
                setEventDate={setEventDate}
                endEventDate={endEventDate}
                setEndEventDate={setEndEventDate}
                startTime={startTime}
                setStartTime={setStartTime}
                endTime={endTime}
                setEndTime={setEndTime}
                color={eventColor}
                setColor={setEventColor}
              />
            ) : (
              <TaskFields
                title={title}
                setTitle={setTitle}
                color={taskColor}
                setColor={setTaskColor}
                dueDate={dueDate}
                setDueDate={setDueDate}
                dueTime={dueTime}
                setDueTime={setDueTime}
                completed={completed}
                setCompleted={setCompleted}
              />
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
                Not (opsiyonel)
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="örn. Kütüphanede çalış"
                rows={2}
                className={INPUT}
              />
            </div>

            {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          </form>

          <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-200 dark:border-slate-700">
            <button type="button" onClick={onClose} className={GHOST_BTN}>
              İptal
            </button>
            <button
              type="button"
              onClick={(e) => onSubmit(e as unknown as React.FormEvent)}
              disabled={busy}
              className={PRIMARY_BTN}
            >
              {busy ? 'Kaydediliyor…' : isEdit ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        </div>
      </div>

      <TemplateFormModal
        open={templateFormOpen}
        editing={templateBeingEdited}
        onClose={() => setTemplateFormOpen(false)}
        onCreated={onTemplateCreated}
      />
    </>
  );
}

// ---- Etkinlik alanları ----
interface EventFieldsProps {
  templates: EventTemplate[];
  templateId: string;
  setTemplateId: (id: string) => void;
  title: string;
  setTitle: (v: string) => void;
  selectedTemplate?: EventTemplate;
  onNewTemplate: () => void;
  onEditTemplate: () => void;
  selectedOptionIds: string[];
  setSelectedOptionIds: (ids: string[]) => void;
  allDay: boolean;
  setAllDay: (v: boolean) => void;
  eventDate: string;
  setEventDate: (v: string) => void;
  endEventDate: string;
  setEndEventDate: (v: string) => void;
  startTime: string;
  setStartTime: (v: string) => void;
  endTime: string;
  setEndTime: (v: string) => void;
  color: string;
  setColor: (v: string) => void;
}

function EventFields(p: EventFieldsProps) {
  const effectiveColor = p.color || p.selectedTemplate?.color || '#3b7dff';

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
          Şablon
        </label>
        <div className="flex gap-2">
          <select
            value={p.templateId}
            onChange={(e) => p.setTemplateId(e.target.value)}
            className={'flex-1 ' + INPUT_DATE}
          >
            <option value="">Tek seferlik (şablonsuz)</option>
            {p.templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          {p.selectedTemplate && (
            <button
              type="button"
              onClick={p.onEditTemplate}
              className={OUTLINE_SMALL}
              title="Bu şablonu düzenle"
            >
              Düzenle
            </button>
          )}
          <button type="button" onClick={p.onNewTemplate} className={PRIMARY_SMALL}>
            + Yeni
          </button>
        </div>
      </div>

      {/* Şablonsuz → başlık zorunlu */}
      {!p.templateId && (
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
            Başlık
          </label>
          <input
            type="text"
            value={p.title}
            onChange={(e) => p.setTitle(e.target.value)}
            placeholder="örn. Veli toplantısı"
            required
            className={INPUT}
          />
        </div>
      )}

      <div className="flex items-center gap-3">
        <ColorPicker value={effectiveColor} onChange={p.setColor} label="Renk" />
        <span className="text-sm text-slate-600 dark:text-slate-300">
          Renk{' '}
          <span className="text-xs text-slate-400 dark:text-slate-500">
            (boşsa şablon rengi)
          </span>
        </span>
        {p.color && (
          <button
            type="button"
            onClick={() => p.setColor('')}
            className={
              'text-xs text-slate-500 hover:underline rounded px-1 ' +
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
              'dark:text-slate-400 dark:focus-visible:ring-offset-slate-800'
            }
          >
            Sıfırla
          </button>
        )}
      </div>

      <TimeRangeFields
        allDay={p.allDay}
        setAllDay={p.setAllDay}
        eventDate={p.eventDate}
        setEventDate={p.setEventDate}
        endEventDate={p.endEventDate}
        setEndEventDate={p.setEndEventDate}
        startTime={p.startTime}
        setStartTime={p.setStartTime}
        endTime={p.endTime}
        setEndTime={p.setEndTime}
      />

      {p.selectedTemplate && (
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2 dark:text-slate-200">
            Seçenekler{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              (opsiyonel)
            </span>
          </label>
          <OptionSelectorTree
            features={p.selectedTemplate.features ?? []}
            selectedIds={p.selectedOptionIds}
            onChange={p.setSelectedOptionIds}
          />
        </div>
      )}
    </div>
  );
}

// ---- Görev alanları ----
interface TaskFieldsProps {
  title: string;
  setTitle: (v: string) => void;
  color: string;
  setColor: (v: string) => void;
  dueDate: string;
  setDueDate: (v: string) => void;
  dueTime: string;
  setDueTime: (v: string) => void;
  completed: boolean;
  setCompleted: (v: boolean) => void;
}

function TaskFields(p: TaskFieldsProps) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
          Başlık
        </label>
        <input
          type="text"
          value={p.title}
          onChange={(e) => p.setTitle(e.target.value)}
          placeholder="örn. Konu tekrarı yap"
          required
          className={INPUT}
        />
      </div>

      <div className="flex items-center gap-3">
        <ColorPicker value={p.color} onChange={p.setColor} label="Renk" />
        <span className="text-sm text-slate-600 dark:text-slate-300">Renk</span>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1 dark:text-slate-300">
            Son tarih
          </label>
          <input
            type="date"
            value={p.dueDate}
            onChange={(e) => p.setDueDate(e.target.value)}
            required
            className={INPUT_DATE}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1 dark:text-slate-300">
            Saat (opsiyonel)
          </label>
          <input
            type="time"
            value={p.dueTime}
            onChange={(e) => p.setDueTime(e.target.value)}
            className={INPUT_DATE}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          checked={p.completed}
          onChange={(e) => p.setCompleted(e.target.checked)}
          className="rounded border-slate-300"
        />
        Tamamlandı
      </label>
    </div>
  );
}

// ---- Ortak zaman alanları (etkinlik + ders programı) ----
interface TimeRangeFieldsProps {
  allDay: boolean;
  setAllDay: (v: boolean) => void;
  eventDate: string;
  setEventDate: (v: string) => void;
  endEventDate: string;
  setEndEventDate: (v: string) => void;
  startTime: string;
  setStartTime: (v: string) => void;
  endTime: string;
  setEndTime: (v: string) => void;
}

const TIME_LABEL = 'block text-xs font-medium text-slate-600 mb-1 dark:text-slate-300';

function TimeRangeFields(p: TimeRangeFieldsProps) {
  // Süre + gece yarısı bilgisi (başlangıç/bitiş saatinden hesaplanır).
  const startMin = hhmmToMinutes(p.startTime);
  const endMin = hhmmToMinutes(p.endTime);
  let durMin: number | null = null;
  let wraps = false;
  if (startMin != null && endMin != null) {
    let d = endMin - startMin;
    if (d <= 0) {
      d += 1440;
      wraps = true;
    }
    durMin = d;
  }

  const applyPreset = (mins: number) => {
    const s = p.startTime || '09:00';
    if (!p.startTime) p.setStartTime(s);
    const sm = hhmmToMinutes(s) ?? 540;
    p.setEndTime(minutesToHHMM(sm + mins));
  };

  const setToday = () => p.setEventDate(toLocalDateInput(new Date()));
  const setTomorrow = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    p.setEventDate(toLocalDateInput(d));
  };

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          checked={p.allDay}
          onChange={(e) => p.setAllDay(e.target.checked)}
          className="rounded border-slate-300"
        />
        Tüm gün
      </label>

      {p.allDay ? (
        <div className="space-y-3">
          <div>
            <label className={TIME_LABEL}>Başlangıç tarihi</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={p.eventDate}
                onChange={(e) => p.setEventDate(e.target.value)}
                required
                className={'flex-1 ' + INPUT_DATE}
              />
              <button type="button" onClick={setToday} className={CHIP}>
                Bugün
              </button>
              <button type="button" onClick={setTomorrow} className={CHIP}>
                Yarın
              </button>
            </div>
          </div>
          <div>
            <label className={TIME_LABEL}>Bitiş tarihi (opsiyonel)</label>
            <input
              type="date"
              value={p.endEventDate}
              onChange={(e) => p.setEndEventDate(e.target.value)}
              className={INPUT_DATE}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Tarih + hızlı seçim */}
          <div>
            <label className={TIME_LABEL}>Tarih</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={p.eventDate}
                onChange={(e) => p.setEventDate(e.target.value)}
                required
                className={'flex-1 ' + INPUT_DATE}
              />
              <button type="button" onClick={setToday} className={CHIP}>
                Bugün
              </button>
              <button type="button" onClick={setTomorrow} className={CHIP}>
                Yarın
              </button>
            </div>
          </div>

          {/* Başlangıç / bitiş saati */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={TIME_LABEL}>Başlangıç saati</label>
              <input
                type="time"
                value={p.startTime}
                onChange={(e) => p.setStartTime(e.target.value)}
                required
                className={INPUT_DATE}
              />
            </div>
            <div>
              <label className={TIME_LABEL}>Bitiş saati</label>
              <input
                type="time"
                value={p.endTime}
                onChange={(e) => p.setEndTime(e.target.value)}
                required
                className={INPUT_DATE}
              />
            </div>
          </div>

          {/* Süre hızlı seçim */}
          <div>
            <label className={TIME_LABEL}>Süre (hızlı seç)</label>
            <div className="flex flex-wrap gap-1.5">
              {DURATION_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => applyPreset(m)}
                  className={durMin === m ? CHIP_ACTIVE : CHIP}
                >
                  {durationLabelTR(m)}
                </button>
              ))}
            </div>
            {durMin != null && (
              <p className="text-xs text-slate-500 mt-2 dark:text-slate-400">
                Süre:{' '}
                <strong className="dark:text-slate-200">{durationLabelTR(durMin)}</strong>
                {wraps && (
                  <span className="ml-1 text-amber-600 dark:text-amber-400">
                    · ertesi güne geçer
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Ders Programı alanları ----
const SP_TYPES: SessionType[] = [
  'question',
  'topic',
  'questionTopic',
  'mock',
  'review',
  'private',
];

interface StudyPlanFieldsProps {
  subjects: Subject[];
  sources: Source[];
  type: SessionType;
  setType: (v: SessionType) => void;
  subjectId: string;
  setSubjectId: (v: string) => void;
  sourceId: string;
  setSourceId: (v: string) => void;
  topicSourceId: string;
  setTopicSourceId: (v: string) => void;
  questionCount: string;
  setQuestionCount: (v: string) => void;
  correctCount: string;
  setCorrectCount: (v: string) => void;
  completion: number;
  setCompletion: (v: number) => void;
  allDay: boolean;
  setAllDay: (v: boolean) => void;
  eventDate: string;
  setEventDate: (v: string) => void;
  endEventDate: string;
  setEndEventDate: (v: string) => void;
  startTime: string;
  setStartTime: (v: string) => void;
  endTime: string;
  setEndTime: (v: string) => void;
  color: string;
  setColor: (v: string) => void;
}

function StudyPlanFields(p: StudyPlanFieldsProps) {
  const subject = p.subjects.find((s) => s.id === p.subjectId);
  const effectiveColor = p.color || subject?.color || '#3b7dff';
  const isQuestion = typeHasQuestions(p.type);

  return (
    <div className="space-y-4">
      {/* Çalışma türü (zorunlu) */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
          Çalışma türü
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {SP_TYPES.map((t) => {
            const active = p.type === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => p.setType(t)}
                aria-pressed={active}
                className={
                  'rounded-lg border-2 px-3 py-2 text-sm font-medium ' +
                  'transition-[transform,background-color,color,border-color] duration-150 ease-out-quart ' +
                  'active:scale-[0.98] ' +
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
                  'dark:focus-visible:ring-offset-slate-800 ' +
                  (active
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300'
                    : 'border-slate-200 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:text-slate-200 dark:hover:border-slate-600')
                }
              >
                {SESSION_TYPE_LABEL[t]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ders (zorunlu) */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
          Ders
        </label>
        <SubjectSelect
          subjects={p.subjects}
          value={p.subjectId}
          onChange={p.setSubjectId}
          required
        />
        {p.subjects.length === 0 && (
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            Henüz ders eklenmedi.{' '}
            <a href="/manage" className="underline">
              Yönet
            </a>{' '}
            sayfasından ekleyebilirsin.
          </p>
        )}
      </div>

      {/* Kaynak(lar) — zorunlu. Soru + Konu türünde ayrı soru & konu kaynağı. */}
      <div className="space-y-2">
        {isQuestionTopic(p.type) ? (
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
                Kaynak (Soru)
              </label>
              <SourceSelect
                sources={p.sources}
                value={p.sourceId}
                onChange={p.setSourceId}
                subjectId={p.subjectId}
                placeholder="Soru kaynağı…"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
                Kaynak (Konu)
              </label>
              <SourceSelect
                sources={p.sources}
                value={p.topicSourceId}
                onChange={p.setTopicSourceId}
                subjectId={p.subjectId}
                placeholder="Konu kaynağı…"
                required
              />
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
              Kaynak
            </label>
            <SourceSelect
              sources={p.sources}
              value={p.sourceId}
              onChange={p.setSourceId}
              subjectId={p.subjectId}
              placeholder="Kaynak seç…"
              required
            />
          </div>
        )}
        {p.sources.length === 0 && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Henüz kaynak eklenmedi.{' '}
            <a href="/manage" className="underline">
              Yönet
            </a>{' '}
            sayfasından ekleyebilirsin.
          </p>
        )}
      </div>

      {/* Renk (opsiyonel — ders rengini geçersiz kılar) */}
      <div className="flex items-center gap-3">
        <ColorPicker value={effectiveColor} onChange={p.setColor} label="Renk" />
        <span className="text-sm text-slate-600 dark:text-slate-300">
          Renk{' '}
          <span className="text-xs text-slate-400 dark:text-slate-500">(boşsa ders rengi)</span>
        </span>
        {p.color && (
          <button
            type="button"
            onClick={() => p.setColor('')}
            className={
              'text-xs text-slate-500 hover:underline rounded px-1 ' +
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
              'dark:text-slate-400 dark:focus-visible:ring-offset-slate-800'
            }
          >
            Sıfırla
          </button>
        )}
      </div>

      <TimeRangeFields
        allDay={p.allDay}
        setAllDay={p.setAllDay}
        eventDate={p.eventDate}
        setEventDate={p.setEventDate}
        endEventDate={p.endEventDate}
        setEndEventDate={p.setEndEventDate}
        startTime={p.startTime}
        setStartTime={p.setStartTime}
        endTime={p.endTime}
        setEndTime={p.setEndTime}
      />

      {/* Soru / doğru sayısı (opsiyonel; sadece soru içeren türlerde) */}
      {isQuestion && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
              Soru Sayısı{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                (opsiyonel)
              </span>
            </label>
            <input
              type="number"
              min={0}
              value={p.questionCount}
              onChange={(e) => p.setQuestionCount(e.target.value)}
              placeholder="örn. 40"
              className={INPUT}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
              Doğru{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                (opsiyonel)
              </span>
            </label>
            <input
              type="number"
              min={0}
              value={p.correctCount}
              onChange={(e) => p.setCorrectCount(e.target.value)}
              placeholder="örn. 32"
              className={INPUT}
            />
          </div>
        </div>
      )}

      {/* Tamamlanma (yüzde; sonradan da güncellenebilir) */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
          Tamamlanma{' '}
          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
            (sonra da güncellenebilir)
          </span>
        </label>
        <select
          value={p.completion}
          onChange={(e) => p.setCompletion(Number(e.target.value))}
          className={INPUT_DATE}
        >
          {COMPLETION_STEPS.map((c) => (
            <option key={c} value={c}>
              %{c}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

// ---- Aktivite Planı alanları (spor & hobi) ----
interface ActivityPlanFieldsProps {
  activities: Activity[];
  activityId: string;
  setActivityId: (v: string) => void;
  targets: Record<string, string>;
  setTargets: (v: Record<string, string>) => void;
  completion: number;
  setCompletion: (v: number) => void;
  allDay: boolean;
  setAllDay: (v: boolean) => void;
  eventDate: string;
  setEventDate: (v: string) => void;
  endEventDate: string;
  setEndEventDate: (v: string) => void;
  startTime: string;
  setStartTime: (v: string) => void;
  endTime: string;
  setEndTime: (v: string) => void;
  color: string;
  setColor: (v: string) => void;
}

function ActivityPlanFields(p: ActivityPlanFieldsProps) {
  const activity = p.activities.find((a) => a.id === p.activityId);
  const effectiveColor = p.color || activity?.color || '#3b7dff';
  // Hedef yalnızca sayısal metriklerde anlamlı; "hangi parça" bir hedef değil.
  const targetMetrics = (activity?.metrics ?? []).filter((m) => metricIsNumeric(m.kind));

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
          Aktivite
        </label>
        <select
          value={p.activityId}
          onChange={(e) => p.setActivityId(e.target.value)}
          required
          className={INPUT}
        >
          <option value="">Aktivite seç…</option>
          {/* Spor ve hobi ayrı sayfalarda yaşıyor; listede de ayrı gruplansın. */}
          {ACTIVITY_CATEGORIES.map((c) => {
            const inCategory = p.activities.filter((a) => !a.archived && a.category === c);
            if (inCategory.length === 0) return null;
            return (
              <optgroup key={c} label={ACTIVITY_CATEGORY_LABEL[c]}>
                {inCategory.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
        {p.activities.length === 0 && (
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            Henüz aktivite tanımlanmadı.{' '}
            <a href="/sports" className="underline">
              Spor
            </a>{' '}
            ya da{' '}
            <a href="/hobbies" className="underline">
              Hobi
            </a>{' '}
            sayfasından ekleyebilirsin.
          </p>
        )}
      </div>

      {activity && targetMetrics.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
            Hedef{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              (opsiyonel)
            </span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {targetMetrics.map((m) => {
              const unit = unitOf(m);
              return (
                <div key={m.id}>
                  <label className={TIME_LABEL}>
                    {m.label}
                    {unit && (
                      <span className="ml-1 text-slate-400 dark:text-slate-500">({unit})</span>
                    )}
                  </label>
                  <input
                    inputMode="decimal"
                    value={p.targets[m.id] ?? ''}
                    onChange={(e) =>
                      p.setTargets({
                        ...p.targets,
                        [m.id]: e.target.value.replace(/[^0-9.,]/g, ''),
                      })
                    }
                    placeholder="—"
                    className={INPUT}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Renk (opsiyonel — aktivite rengini geçersiz kılar) */}
      <div className="flex items-center gap-3">
        <ColorPicker value={effectiveColor} onChange={p.setColor} label="Renk" />
        <span className="text-sm text-slate-600 dark:text-slate-300">
          Renk{' '}
          <span className="text-xs text-slate-400 dark:text-slate-500">
            (boşsa aktivite rengi)
          </span>
        </span>
        {p.color && (
          <button
            type="button"
            onClick={() => p.setColor('')}
            className={
              'text-xs text-slate-500 hover:underline rounded px-1 ' +
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
              'dark:text-slate-400 dark:focus-visible:ring-offset-slate-800'
            }
          >
            Sıfırla
          </button>
        )}
      </div>

      <TimeRangeFields
        allDay={p.allDay}
        setAllDay={p.setAllDay}
        eventDate={p.eventDate}
        setEventDate={p.setEventDate}
        endEventDate={p.endEventDate}
        setEndEventDate={p.setEndEventDate}
        startTime={p.startTime}
        setStartTime={p.setStartTime}
        endTime={p.endTime}
        setEndTime={p.setEndTime}
      />

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
          Tamamlanma{' '}
          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
            (kayıt girilince kendiliğinden %100 olur)
          </span>
        </label>
        <select
          value={p.completion}
          onChange={(e) => p.setCompletion(Number(e.target.value))}
          className={INPUT_DATE}
        >
          {COMPLETION_STEPS.map((c) => (
            <option key={c} value={c}>
              %{c}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

// ---- Antrenman Planı alanları (spor) ----
interface WorkoutPlanFieldsProps {
  templates: WorkoutTemplate[];
  templateId: string;
  setTemplateId: (v: string) => void;
  /** Düzenlenen planın şablonu silinmişse eski adı listede görünsün. */
  fallbackName?: string;
  completion: number;
  setCompletion: (v: number) => void;
  allDay: boolean;
  setAllDay: (v: boolean) => void;
  eventDate: string;
  setEventDate: (v: string) => void;
  endEventDate: string;
  setEndEventDate: (v: string) => void;
  startTime: string;
  setStartTime: (v: string) => void;
  endTime: string;
  setEndTime: (v: string) => void;
  color: string;
  setColor: (v: string) => void;
}

function WorkoutPlanFields(p: WorkoutPlanFieldsProps) {
  const template = p.templates.find((t) => t.id === p.templateId);
  const effectiveColor = p.color || WORKOUT_COLOR;
  const orphan = !!p.templateId && !template && !!p.fallbackName;

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
          Antrenman şablonu
        </label>
        <select
          value={p.templateId}
          onChange={(e) => p.setTemplateId(e.target.value)}
          required
          className={INPUT}
        >
          <option value="">Şablon seç…</option>
          {orphan && <option value={p.templateId}>{p.fallbackName} (silinmiş şablon)</option>}
          {p.templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        {template && (
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            {templateSummary(template)}
          </p>
        )}
        {p.templates.length === 0 && (
          <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
            Henüz şablon yok.{' '}
            <a href="/sports" className="underline">
              Spor
            </a>{' '}
            sayfasından oluşturabilirsin.
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        <ColorPicker value={effectiveColor} onChange={p.setColor} label="Renk" />
        <span className="text-sm text-slate-600 dark:text-slate-300">Renk</span>
        {p.color && (
          <button
            type="button"
            onClick={() => p.setColor('')}
            className={
              'text-xs text-slate-500 hover:underline rounded px-1 ' +
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
              'dark:text-slate-400 dark:focus-visible:ring-offset-slate-800'
            }
          >
            Sıfırla
          </button>
        )}
      </div>

      <TimeRangeFields
        allDay={p.allDay}
        setAllDay={p.setAllDay}
        eventDate={p.eventDate}
        setEventDate={p.setEventDate}
        endEventDate={p.endEventDate}
        setEndEventDate={p.setEndEventDate}
        startTime={p.startTime}
        setStartTime={p.setStartTime}
        endTime={p.endTime}
        setEndTime={p.setEndTime}
      />

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
          Tamamlanma{' '}
          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
            (antrenman kaydedilince kendiliğinden %100 olur)
          </span>
        </label>
        <select
          value={p.completion}
          onChange={(e) => p.setCompletion(Number(e.target.value))}
          className={INPUT_DATE}
        >
          {COMPLETION_STEPS.map((c) => (
            <option key={c} value={c}>
              %{c}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
