import {
  formatHourLabel,
  isSameDay,
  isToday,
  weekDays,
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
const SLOT_HEIGHT = 40; // px, 1 saat = 40px

// Hem etkinlik hem ders programı için: gün içindeki konum/yükseklik.
// Zaman ızgarasına yerleşen üç öğe türü aynı başlangıç/bitiş alanlarını taşır.
type TimedItem = CalendarEvent | CalendarStudyPlan | CalendarActivityPlan | CalendarWorkoutPlan;

function getEventOverlap(ev: TimedItem, day: Date): {
  topPx: number;
  heightPx: number;
} | null {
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
  const topPx = (startMin / 60) * SLOT_HEIGHT;
  const heightPx = Math.max(((endMin - startMin) / 60) * SLOT_HEIGHT, 18);
  return { topPx, heightPx };
}

export default function WeekView({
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
  const days = weekDays(cursor);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl dark:bg-slate-800 dark:border-slate-700 overflow-hidden">
      <div className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-slate-200 dark:border-slate-700">
        <div className="text-xs text-slate-500 px-2 py-2 dark:text-slate-400">&nbsp;</div>
        {days.map((d, i) => (
          <div
            key={d.toISOString()}
            className="px-2 py-2 text-center border-l border-slate-200 dark:border-slate-700"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{WEEKDAY_LABELS_TR[i]}</p>
            <p
              className={`text-sm font-medium inline-flex items-center justify-center w-7 h-7 rounded-full ${
                isToday(d) ? 'bg-brand-500 text-white' : 'dark:text-slate-200'
              }`}
            >
              {d.getDate()}
            </p>
          </div>
        ))}
      </div>

      <AllDayBand
        days={days}
        events={events}
        tasks={tasks}
        studyPlans={studyPlans}
        activityPlans={activityPlans}
        workoutPlans={workoutPlans}
        templatesById={templatesById}
        subjectsById={subjectsById}
        activitiesById={activitiesById}
        onEventClick={onEventClick}
        onTaskClick={onTaskClick}
        onStudyPlanClick={onStudyPlanClick}
        onActivityPlanClick={onActivityPlanClick}
        onWorkoutPlanClick={onWorkoutPlanClick}
      />

      <div className="relative overflow-x-auto">
        <div className="grid grid-cols-[60px_repeat(7,1fr)]">
          <div>
            {HOURS.map((h) => (
              <div
                key={h}
                style={{ height: SLOT_HEIGHT }}
                className="text-[10px] text-slate-400 dark:text-slate-500 text-right pr-2 pt-0.5 border-t border-slate-100 dark:border-slate-700"
              >
                {formatHourLabel(h)}
              </div>
            ))}
          </div>
          {days.map((day) => {
            const dayTimedEvents = events.filter((ev) => {
              if (ev.allDay) return false;
              return getEventOverlap(ev, day) !== null;
            });
            const dayTimedPlans = studyPlans.filter((p) => {
              if (p.allDay) return false;
              return getEventOverlap(p, day) !== null;
            });
            const dayTimedActivityPlans = activityPlans.filter((p) => {
              if (p.allDay) return false;
              return getEventOverlap(p, day) !== null;
            });
            const dayTimedWorkoutPlans = workoutPlans.filter((p) => {
              if (p.allDay) return false;
              return getEventOverlap(p, day) !== null;
            });
            return (
              <div
                key={day.toISOString()}
                className="relative border-l border-slate-200 dark:border-slate-700"
              >
                {HOURS.map((h) => (
                  <div
                    key={h}
                    style={{ height: SLOT_HEIGHT }}
                    className="border-t border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/30 cursor-pointer"
                    onClick={() => {
                      const slot = new Date(day);
                      slot.setHours(h, 0, 0, 0);
                      onSlotClick(slot);
                    }}
                  />
                ))}
                {dayTimedEvents.map((ev) => {
                  const o = getEventOverlap(ev, day);
                  if (!o) return null;
                  return (
                    <div
                      key={ev.id}
                      style={{ top: o.topPx, height: o.heightPx, left: 2, right: 2 }}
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
                {dayTimedPlans.map((p) => {
                  const o = getEventOverlap(p, day);
                  if (!o) return null;
                  return (
                    <div
                      key={p.id}
                      style={{ top: o.topPx, height: o.heightPx, left: 2, right: 2 }}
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
                {dayTimedActivityPlans.map((p) => {
                  const o = getEventOverlap(p, day);
                  if (!o) return null;
                  return (
                    <div
                      key={p.id}
                      style={{ top: o.topPx, height: o.heightPx, left: 2, right: 2 }}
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
                {dayTimedWorkoutPlans.map((p) => {
                  const o = getEventOverlap(p, day);
                  if (!o) return null;
                  return (
                    <div
                      key={p.id}
                      style={{ top: o.topPx, height: o.heightPx, left: 2, right: 2 }}
                      className="absolute"
                    >
                      <WorkoutPlanChip plan={p} onClick={onWorkoutPlanClick} fill />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface AllDayProps {
  days: Date[];
  events: CalendarEvent[];
  tasks: CalendarTask[];
  studyPlans: CalendarStudyPlan[];
  activityPlans: CalendarActivityPlan[];
  workoutPlans: CalendarWorkoutPlan[];
  templatesById: Record<string, EventTemplate>;
  subjectsById: Record<string, Subject>;
  activitiesById: Record<string, Activity>;
  onEventClick: (ev: CalendarEvent) => void;
  onTaskClick: (t: CalendarTask) => void;
  onStudyPlanClick: (p: CalendarStudyPlan) => void;
  onActivityPlanClick: (p: CalendarActivityPlan) => void;
  onWorkoutPlanClick: (p: CalendarWorkoutPlan) => void;
}

function overlapsAllDay(item: { startsAt: { toDate(): Date }; endsAt: { toDate(): Date } }, day: Date): boolean {
  const s = item.startsAt.toDate();
  const e = item.endsAt.toDate();
  const dayStart = new Date(day);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(day);
  dayEnd.setHours(23, 59, 59, 999);
  return s.getTime() <= dayEnd.getTime() && e.getTime() >= dayStart.getTime();
}

function AllDayBand({
  days,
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
}: AllDayProps) {
  const allDayEvents = events.filter((e) => e.allDay);
  const allDayPlans = studyPlans.filter((p) => p.allDay);
  const allDayActivityPlans = activityPlans.filter((p) => p.allDay);
  const allDayWorkoutPlans = workoutPlans.filter((p) => p.allDay);
  return (
    <div className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-slate-200 dark:border-slate-700 min-h-[36px]">
      <div className="text-[10px] text-slate-400 dark:text-slate-500 px-2 py-1">Tüm gün</div>
      {days.map((day) => {
        const dayAllDay = allDayEvents.filter((ev) => overlapsAllDay(ev, day));
        const dayAllDayPlans = allDayPlans.filter((p) => overlapsAllDay(p, day));
        const dayAllDayActivityPlans = allDayActivityPlans.filter((p) =>
          overlapsAllDay(p, day),
        );
        const dayAllDayWorkoutPlans = allDayWorkoutPlans.filter((p) => overlapsAllDay(p, day));
        const dayTasks = tasks.filter((t) => isSameDay(t.dueAt.toDate(), day));
        return (
          <div
            key={day.toISOString()}
            className="border-l border-slate-200 dark:border-slate-700 p-1 space-y-0.5"
          >
            {dayAllDayPlans.map((p) => (
              <StudyPlanChip
                key={p.id}
                plan={p}
                subjectsById={subjectsById}
                onClick={onStudyPlanClick}
                compact
              />
            ))}
            {dayAllDayWorkoutPlans.map((p) => (
              <WorkoutPlanChip
                key={p.id}
                plan={p}
                onClick={onWorkoutPlanClick}
                compact
              />
            ))}
            {dayAllDayActivityPlans.map((p) => (
              <ActivityPlanChip
                key={p.id}
                plan={p}
                activitiesById={activitiesById}
                onClick={onActivityPlanClick}
                compact
              />
            ))}
            {dayAllDay.map((ev) => (
              <EventChip
                key={ev.id}
                event={ev}
                templatesById={templatesById}
                onClick={onEventClick}
                compact
              />
            ))}
            {dayTasks.map((t) => (
              <TaskChip key={t.id} task={t} onClick={onTaskClick} compact />
            ))}
          </div>
        );
      })}
    </div>
  );
}
