import { useEffect, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type {
  CalendarActivityPlan,
  CalendarEvent,
  CalendarStudyPlan,
  CalendarTask,
  CalendarWorkoutPlan,
} from '../types';

export function useCalendarItems() {
  const { user } = useAuth();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [tasks, setTasks] = useState<CalendarTask[]>([]);
  const [studyPlans, setStudyPlans] = useState<CalendarStudyPlan[]>([]);
  const [activityPlans, setActivityPlans] = useState<CalendarActivityPlan[]>([]);
  const [workoutPlans, setWorkoutPlans] = useState<CalendarWorkoutPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setEvents([]);
      setTasks([]);
      setStudyPlans([]);
      setActivityPlans([]);
      setWorkoutPlans([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'calendarItems'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const evs: CalendarEvent[] = [];
      const ts: CalendarTask[] = [];
      const sps: CalendarStudyPlan[] = [];
      const aps: CalendarActivityPlan[] = [];
      const wps: CalendarWorkoutPlan[] = [];
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        if (data.kind === 'event') {
          evs.push({ id: d.id, ...(data as Omit<CalendarEvent, 'id'>) });
        } else if (data.kind === 'task') {
          ts.push({ id: d.id, ...(data as Omit<CalendarTask, 'id'>) });
        } else if (data.kind === 'studyPlan') {
          sps.push({ id: d.id, ...(data as Omit<CalendarStudyPlan, 'id'>) });
        } else if (data.kind === 'activityPlan') {
          aps.push({ id: d.id, ...(data as Omit<CalendarActivityPlan, 'id'>) });
        } else if (data.kind === 'workoutPlan') {
          wps.push({ id: d.id, ...(data as Omit<CalendarWorkoutPlan, 'id'>) });
        }
      });
      setEvents(evs);
      setTasks(ts);
      setStudyPlans(sps);
      setActivityPlans(aps);
      setWorkoutPlans(wps);
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { events, tasks, studyPlans, activityPlans, workoutPlans, loading };
}
