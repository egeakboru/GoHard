import { useEffect, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { WorkoutTemplate } from '../types';

export function useWorkoutTemplates() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setTemplates([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'workoutTemplates'), orderBy('name'));
    const unsub = onSnapshot(q, (snap) => {
      setTemplates(
        snap.docs.map((d) => {
          const data = d.data() as Omit<WorkoutTemplate, 'id'>;
          return { id: d.id, ...data, items: data.items ?? [] };
        }),
      );
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { templates, loading };
}
