import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCalendarItems } from '../hooks/useCalendarItems';
import { useEventTemplates } from '../hooks/useEventTemplates';
import { useSubjects } from '../hooks/useSubjects';
import { useSources } from '../hooks/useSources';
import { useActivities } from '../hooks/useActivities';
import { useWorkoutTemplates } from '../hooks/useWorkoutTemplates';
import CalendarHeader from '../components/calendar/CalendarHeader';
import MonthView from '../components/calendar/MonthView';
import WeekView from '../components/calendar/WeekView';
import DayView from '../components/calendar/DayView';
import ItemFormModal from '../components/calendar/ItemFormModal';
import ItemDetailModal from '../components/calendar/ItemDetailModal';
import TemplateManagerModal from '../components/calendar/TemplateManagerModal';
import TemplateFormModal from '../components/calendar/TemplateFormModal';
import WeeklyGoalsCard from '../components/calendar/WeeklyGoalsCard';
import LogFormModal from '../components/activities/LogFormModal';
import type { CalendarView } from '../lib/calendar';
import type {
  Activity,
  CalendarActivityPlan,
  CalendarEvent,
  CalendarItem,
  CalendarStudyPlan,
  CalendarTask,
  CalendarWorkoutPlan,
  EventTemplate,
  Subject,
} from '../types';

export default function Calendar() {
  const { events, tasks, studyPlans, activityPlans, workoutPlans, loading } = useCalendarItems();
  const { templates, templatesById, loading: templatesLoading } = useEventTemplates();
  const { subjects, loading: subjectsLoading } = useSubjects();
  const { sources, loading: sourcesLoading } = useSources();
  const { activities, loading: activitiesLoading } = useActivities();
  const { templates: workoutTemplates, loading: workoutTemplatesLoading } =
    useWorkoutTemplates();
  const navigate = useNavigate();

  const subjectsById = useMemo(() => {
    const map: Record<string, Subject> = {};
    subjects.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [subjects]);

  const activitiesById = useMemo(() => {
    const map: Record<string, Activity> = {};
    activities.forEach((a) => {
      map[a.id] = a;
    });
    return map;
  }, [activities]);

  const [view, setView] = useState<CalendarView>('month');
  const [cursor, setCursor] = useState<Date>(new Date());

  const [formOpen, setFormOpen] = useState(false);
  const [formInitialDate, setFormInitialDate] = useState<Date>(new Date());
  const [editingItem, setEditingItem] = useState<CalendarItem | undefined>(undefined);

  const [detailItem, setDetailItem] = useState<CalendarItem | null>(null);

  const [templateManagerOpen, setTemplateManagerOpen] = useState(false);

  const [templateFormOpen, setTemplateFormOpen] = useState(false);
  const [templateBeingEdited, setTemplateBeingEdited] = useState<EventTemplate | undefined>(
    undefined,
  );

  // "Yaptım" akışı: plandan doldurulmuş aktivite kayıt formu.
  const [loggingPlan, setLoggingPlan] = useState<CalendarActivityPlan | null>(null);

  const openCreate = (date?: Date) => {
    setEditingItem(undefined);
    setFormInitialDate(date ?? cursor);
    setFormOpen(true);
  };

  const openEdit = (item: CalendarItem) => {
    setDetailItem(null);
    setEditingItem(item);
    setFormInitialDate(
      item.kind === 'task' ? item.dueAt.toDate() : item.startsAt.toDate(),
    );
    setFormOpen(true);
  };

  const openEditTemplate = (template: EventTemplate) => {
    setDetailItem(null);
    setTemplateBeingEdited(template);
    setTemplateFormOpen(true);
  };

  const openLogFromPlan = (plan: CalendarActivityPlan) => {
    setDetailItem(null);
    setLoggingPlan(plan);
  };

  const onMonthDayClick = (date: Date) => {
    setView('day');
    setCursor(date);
  };

  const onEventClick = (ev: CalendarEvent) => setDetailItem(ev);
  const onTaskClick = (t: CalendarTask) => setDetailItem(t);
  const onStudyPlanClick = (p: CalendarStudyPlan) => setDetailItem(p);
  const onActivityPlanClick = (p: CalendarActivityPlan) => setDetailItem(p);
  const onWorkoutPlanClick = (p: CalendarWorkoutPlan) => setDetailItem(p);

  // Antrenman ekranları Spor sayfasında yaşar; takvim yalnızca oraya yönlendirir.
  const onStartWorkout = (plan: CalendarWorkoutPlan) =>
    navigate(`/sports?plan=${plan.id}&action=start`);
  const onLogWorkout = (plan: CalendarWorkoutPlan) =>
    navigate(`/sports?plan=${plan.id}&action=log`);

  const isLoading =
    loading ||
    templatesLoading ||
    subjectsLoading ||
    sourcesLoading ||
    activitiesLoading ||
    workoutTemplatesLoading;

  const viewProps = {
    cursor,
    events,
    tasks,
    studyPlans,
    activityPlans,
    workoutPlans,
    templatesById,
    subjectsById,
    activitiesById,
    onEventClick,
    onTaskClick,
    onStudyPlanClick,
    onActivityPlanClick,
    onWorkoutPlanClick,
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold mb-4 dark:text-slate-100">Takvim</h1>

      <WeeklyGoalsCard />

      <CalendarHeader
        cursor={cursor}
        setCursor={setCursor}
        view={view}
        setView={setView}
        onCreate={() => openCreate()}
        onManageTemplates={() => setTemplateManagerOpen(true)}
      />

      {isLoading ? (
        <div
          className="h-[480px] rounded-2xl bg-slate-100 animate-pulse dark:bg-slate-800"
          aria-label="Takvim yükleniyor"
          role="status"
        />
      ) : view === 'month' ? (
        <MonthView {...viewProps} onDayClick={onMonthDayClick} />
      ) : view === 'week' ? (
        <WeekView {...viewProps} onSlotClick={(d) => openCreate(d)} />
      ) : (
        <DayView {...viewProps} onSlotClick={(d) => openCreate(d)} />
      )}

      <ItemFormModal
        open={formOpen}
        initialDate={formInitialDate}
        templates={templates}
        subjects={subjects}
        sources={sources}
        activities={activities}
        workoutTemplates={workoutTemplates}
        editing={editingItem}
        onClose={() => setFormOpen(false)}
      />

      {detailItem && (
        <ItemDetailModal
          item={detailItem}
          templatesById={templatesById}
          subjects={subjects}
          sources={sources}
          activities={activities}
          workoutTemplates={workoutTemplates}
          onClose={() => setDetailItem(null)}
          onEdit={openEdit}
          onEditTemplate={openEditTemplate}
          onLogActivity={openLogFromPlan}
          onStartWorkout={onStartWorkout}
          onLogWorkout={onLogWorkout}
        />
      )}

      <LogFormModal
        open={!!loggingPlan}
        activity={loggingPlan ? (activitiesById[loggingPlan.activityId] ?? null) : null}
        plan={loggingPlan}
        onClose={() => setLoggingPlan(null)}
      />

      <TemplateManagerModal
        open={templateManagerOpen}
        templates={templates}
        onClose={() => setTemplateManagerOpen(false)}
      />

      <TemplateFormModal
        open={templateFormOpen}
        editing={templateBeingEdited}
        onClose={() => setTemplateFormOpen(false)}
      />
    </div>
  );
}
