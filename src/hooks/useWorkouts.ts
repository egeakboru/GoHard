import { useEffect, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { Workout } from '../types';

/** Antrenmanlar, yeniden eskiye. */
export function useWorkouts() {
  const { user } = useAuth();
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setWorkouts([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'workouts'), orderBy('startedAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setWorkouts(
        snap.docs.map((d) => {
          const data = d.data() as Omit<Workout, 'id'>;
          return { id: d.id, ...data, entries: data.entries ?? [] };
        }),
      );
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { workouts, loading };
}
