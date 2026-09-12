import {
  isSameDay,
  isToday,
  monthGrid,
  WEEKDAY_LABELS_TR,
} from '../../lib/calendar';
import type {
  Activity,
  CalendarActivityPlan,
  CalendarEvent,
  CalendarStudyPlan,
  CalendarTask,
  CalendarWorkoutPlan,
  EventTemplate,
  Subject,
} from '../../types';
import EventChip from './EventChip';
import TaskChip from './TaskChip';
import StudyPlanChip from './StudyPlanChip';
import ActivityPlanChip from './ActivityPlanChip';
import WorkoutPlanChip from './WorkoutPlanChip';

interface Props {
  cursor: Date; // ay içindeki herhangi bir gün
  events: CalendarEvent[];
  tasks: CalendarTask[];
  studyPlans: CalendarStudyPlan[];
  activityPlans: CalendarActivityPlan[];
  workoutPlans: CalendarWorkoutPlan[];
  templatesById: Record<string, EventTemplate>;
  subjectsById: Record<string, Subject>;
  activitiesById: Record<string, Activity>;
  onDayClick: (date: Date) => void;
  onEventClick: (event: CalendarEvent) => void;
  onTaskClick: (task: CalendarTask) => void;
  onStudyPlanClick: (plan: CalendarStudyPlan) => void;
  onActivityPlanClick: (plan: CalendarActivityPlan) => void;
  onWorkoutPlanClick: (plan: CalendarWorkoutPlan) => void;
}

// Başlangıç/bitiş zamanı taşıyan öğeler (etkinlik & ders programı) için ortak gün filtresi.
function spansDay(item: { startsAt: { toDate(): Date }; endsAt: { toDate(): Date } }, date: Date): boolean {
  const start = item.startsAt.toDate();
  const end = item.endsAt.toDate();
  const dayStart = new Date(date);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(date);
  dayEnd.setHours(23, 59, 59, 999);
  return start.getTime() <= dayEnd.getTime() && end.getTime() >= dayStart.getTime();
}

function tasksOnDay(tasks: CalendarTask[], date: Date): CalendarTask[] {
  return tasks.filter((t) => isSameDay(t.dueAt.toDate(), date));
}

export default function MonthView({
  cursor,
  events,
  tasks,
  studyPlans,
  activityPlans,
  workoutPlans,
  templatesById,
  subjectsById,
  activitiesById,
  onDayClick,
  onEventClick,
  onTaskClick,
  onStudyPlanClick,
  onActivityPlanClick,
  onWorkoutPlanClick,
}: Props) {
  const grid = monthGrid(cursor);
  const currentMonth = cursor.getMonth();

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden dark:bg-slate-800 dark:border-slate-700">
      <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-700">
        {WEEKDAY_LABELS_TR.map((wd) => (
          <div
            key={wd}
            className="px-2 py-2 text-xs font-medium text-slate-500 text-center dark:text-slate-400 dark:bg-slate-700/30"
          >
            {wd}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 grid-rows-6">
        {grid.flat().map((day) => {
          const inMonth = day.getMonth() === currentMonth;
          const today = isToday(day);
          const dayPlans = studyPlans.filter((p) => spansDay(p, day));
          const dayActivityPlans = activityPlans.filter((p) => spansDay(p, day));
          const dayWorkoutPlans = workoutPlans.filter((p) => spansDay(p, day));
          const dayEvents = events.filter((ev) => spansDay(ev, day));
          const dayTasks = tasksOnDay(tasks, day);
          const visiblePlans = dayPlans.slice(0, 2);
          const visibleActivityPlans = dayActivityPlans.slice(0, 1);
          const visibleWorkoutPlans = dayWorkoutPlans.slice(0, 1);
          const visibleEvents = dayEvents.slice(0, 2);
          const visibleTasks = dayTasks.slice(0, 1);
          const overflow =
            dayPlans.length +
            dayActivityPlans.length +
            dayWorkoutPlans.length +
            dayEvents.length +
            dayTasks.length -
            (visiblePlans.length +
              visibleActivityPlans.length +
              visibleWorkoutPlans.length +
              visibleEvents.length +
              visibleTasks.length);

          return (
            <div
              key={day.toISOString()}
              onClick={() => onDayClick(day)}
              className={`min-h-[88px] sm:min-h-[110px] border-r border-b border-slate-200 p-1 cursor-pointer hover:bg-slate-50 transition dark:border-slate-700 dark:hover:bg-slate-700/30 ${
                inMonth ? '' : 'bg-slate-50/60 dark:bg-slate-900/30'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span
                  className={`text-xs inline-flex items-center justify-center w-6 h-6 rounded-full ${
                    today
                      ? 'bg-brand-500 text-white font-semibold'
                      : inMonth
                        ? 'text-slate-700 dark:text-slate-200'
                        : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {day.getDate()}
                </span>
              </div>
              <div className="space-y-0.5">
                {visiblePlans.map((p) => (
                  <StudyPlanChip
                    key={p.id}
                    plan={p}
                    subjectsById={subjectsById}
                    onClick={onStudyPlanClick}
                    compact
                  />
                ))}
                {visibleWorkoutPlans.map((p) => (
                  <WorkoutPlanChip
                    key={p.id}
                    plan={p}
                    onClick={onWorkoutPlanClick}
                    compact
                  />
                ))}
                {visibleActivityPlans.map((p) => (
                  <ActivityPlanChip
                    key={p.id}
                    plan={p}
                    activitiesById={activitiesById}
                    onClick={onActivityPlanClick}
                    compact
                  />
                ))}
                {visibleEvents.map((ev) => (
                  <EventChip
                    key={ev.id}
                    event={ev}
                    templatesById={templatesById}
                    onClick={onEventClick}
                    compact
                  />
                ))}
                {visibleTasks.map((t) => (
                  <TaskChip key={t.id} task={t} onClick={onTaskClick} compact />
                ))}
                {overflow > 0 && (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 px-1">
                    +{overflow} daha
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
