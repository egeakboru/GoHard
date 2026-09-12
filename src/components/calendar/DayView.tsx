import {
  formatHourLabel,
  isSameDay,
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
  cursor: Date;
  events: CalendarEvent[];
  tasks: CalendarTask[];
  studyPlans: CalendarStudyPlan[];
  activityPlans: CalendarActivityPlan[];
  workoutPlans: CalendarWorkoutPlan[];
  templatesById: Record<string, EventTemplate>;
  subjectsById: Record<string, Subject>;
  activitiesById: Record<string, Activity>;
  onSlotClick: (date: Date) => void;
  onEventClick: (event: CalendarEvent) => void;
  onTaskClick: (task: CalendarTask) => void;
  onStudyPlanClick: (plan: CalendarStudyPlan) => void;
  onActivityPlanClick: (plan: CalendarActivityPlan) => void;
  onWorkoutPlanClick: (plan: CalendarWorkoutPlan) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const SLOT_HEIGHT = 48;

// Zaman ızgarasına yerleşen üç öğe türü aynı başlangıç/bitiş alanlarını taşır.
type TimedItem = CalendarEvent | CalendarStudyPlan | CalendarActivityPlan | CalendarWorkoutPlan;

function getEventOverlap(ev: TimedItem, day: Date) {
  const start = ev.startsAt.toDate();
  const end = ev.endsAt.toDate();
  const dayStart = new Date(day);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(day);
  dayEnd.setHours(23, 59, 59, 999);
  if (start.getTime() > dayEnd.getTime() || end.getTime() < dayStart.getTime()) return null;
  const clampedStart = start.getTime() < dayStart.getTime() ? dayStart : start;
  const clampedEnd = end.getTime() > dayEnd.getTime() ? dayEnd : end;
  const startMin = (clampedStart.getTime() - dayStart.getTime()) / 60000;
  const endMin = (clampedEnd.getTime() - dayStart.getTime()) / 60000;
  return {
    topPx: (startMin / 60) * SLOT_HEIGHT,
    heightPx: Math.max(((endMin - startMin) / 60) * SLOT_HEIGHT, 22),
  };
}

export default function DayView({
  cursor,
  events,
  tasks,
  studyPlans,
  activityPlans,
  workoutPlans,
  templatesById,
  subjectsById,
  activitiesById,
  onSlotClick,
  onEventClick,
  onTaskClick,
  onStudyPlanClick,
  onActivityPlanClick,
  onWorkoutPlanClick,
}: Props) {
  const overlapsDay = (item: TimedItem) => {
    const s = item.startsAt.toDate();
    const e = item.endsAt.toDate();
    const dayStart = new Date(cursor);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(cursor);
    dayEnd.setHours(23, 59, 59, 999);
    return s.getTime() <= dayEnd.getTime() && e.getTime() >= dayStart.getTime();
  };

  const allDayEvents = events.filter((ev) => ev.allDay && overlapsDay(ev));
  const allDayPlans = studyPlans.filter((p) => p.allDay && overlapsDay(p));
  const timedEvents = events.filter((ev) => !ev.allDay && getEventOverlap(ev, cursor) !== null);
  const timedPlans = studyPlans.filter((p) => !p.allDay && getEventOverlap(p, cursor) !== null);
  const allDayActivityPlans = activityPlans.filter((p) => p.allDay && overlapsDay(p));
  const timedActivityPlans = activityPlans.filter(
    (p) => !p.allDay && getEventOverlap(p, cursor) !== null,
  );
  const allDayWorkoutPlans = workoutPlans.filter((p) => p.allDay && overlapsDay(p));
  const timedWorkoutPlans = workoutPlans.filter(
    (p) => !p.allDay && getEventOverlap(p, cursor) !== null,
  );
  const dayTasks = tasks.filter((t) => isSameDay(t.dueAt.toDate(), cursor));

  return (
    <div className="bg-white border border-slate-200 rounded-2xl dark:bg-slate-800 dark:border-slate-700 overflow-hidden">
      {(allDayEvents.length > 0 ||
        allDayPlans.length > 0 ||
        allDayActivityPlans.length > 0 ||
        allDayWorkoutPlans.length > 0 ||
        dayTasks.length > 0) && (
        <div className="border-b border-slate-200 dark:border-slate-700 p-3 space-y-1">
          <p className="text-xs text-slate-500 mb-1 dark:text-slate-400">Tüm gün & Görevler</p>
          {allDayPlans.map((p) => (
            <StudyPlanChip
              key={p.id}
              plan={p}
              subjectsById={subjectsById}
              onClick={onStudyPlanClick}
            />
          ))}
          {allDayWorkoutPlans.map((p) => (
            <WorkoutPlanChip
              key={p.id}
              plan={p}
              onClick={onWorkoutPlanClick}
            />
          ))}
          {allDayActivityPlans.map((p) => (
            <ActivityPlanChip
              key={p.id}
              plan={p}
              activitiesById={activitiesById}
              onClick={onActivityPlanClick}
            />
          ))}
          {allDayEvents.map((ev) => (
            <EventChip
              key={ev.id}
              event={ev}
              templatesById={templatesById}
              onClick={onEventClick}
            />
          ))}
          {dayTasks.map((t) => (
            <TaskChip key={t.id} task={t} onClick={onTaskClick} />
          ))}
        </div>
      )}

      <div className="grid grid-cols-[64px_1fr] relative">
        <div>
          {HOURS.map((h) => (
            <div
              key={h}
              style={{ height: SLOT_HEIGHT }}
              className="text-[11px] text-slate-400 dark:text-slate-500 text-right pr-2 pt-0.5 border-t border-slate-100 dark:border-slate-700"
            >
              {formatHourLabel(h)}
            </div>
          ))}
        </div>
        <div className="relative border-l border-slate-200 dark:border-slate-700">
          {HOURS.map((h) => (
            <div
              key={h}
              style={{ height: SLOT_HEIGHT }}
              className="border-t border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/30 cursor-pointer"
              onClick={() => {
                const slot = new Date(cursor);
                slot.setHours(h, 0, 0, 0);
                onSlotClick(slot);
              }}
            />
          ))}
          {timedEvents.map((ev) => {
            const o = getEventOverlap(ev, cursor);
            if (!o) return null;
            return (
              <div
                key={ev.id}
                style={{ top: o.topPx, height: o.heightPx, left: 4, right: 4 }}
                className="absolute"
              >
                <EventChip
                  event={ev}
                  templatesById={templatesById}
                  onClick={onEventClick}
                  fill
                />
              </div>
            );
          })}
          {timedPlans.map((p) => {
            const o = getEventOverlap(p, cursor);
            if (!o) return null;
            return (
              <div
                key={p.id}
                style={{ top: o.topPx, height: o.heightPx, left: 4, right: 4 }}
                className="absolute"
              >
                <StudyPlanChip
                  plan={p}
                  subjectsById={subjectsById}
                  onClick={onStudyPlanClick}
                  fill
                />
              </div>
            );
          })}
          {timedActivityPlans.map((p) => {
            const o = getEventOverlap(p, cursor);
            if (!o) return null;
            return (
              <div
                key={p.id}
                style={{ top: o.topPx, height: o.heightPx, left: 4, right: 4 }}
                className="absolute"
              >
                <ActivityPlanChip
                  plan={p}
                  activitiesById={activitiesById}
                  onClick={onActivityPlanClick}
                  fill
                />
              </div>
            );
          })}
          {timedWorkoutPlans.map((p) => {
            const o = getEventOverlap(p, cursor);
            if (!o) return null;
            return (
              <div
                key={p.id}
                style={{ top: o.topPx, height: o.heightPx, left: 4, right: 4 }}
                className="absolute"
              >
                <WorkoutPlanChip plan={p} onClick={onWorkoutPlanClick} fill />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
