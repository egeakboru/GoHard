import { useEffect, useMemo, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import { mergeExercises } from '../lib/workout';
import type { Exercise } from '../types';

/**
 * Egzersiz listesi: hazır katalog + kullanıcının eklediklerinin birleşimi.
 * `custom` ayrıca döner çünkü yalnızca onlar düzenlenip silinebilir.
 */
export function useExercises() {
  const { user } = useAuth();
  const [custom, setCustom] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setCustom([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'exercises'), orderBy('name'));
    const unsub = onSnapshot(q, (snap) => {
      setCustom(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Exercise, 'id'>) })));
      setLoading(false);
    });
    return unsub;
  }, [user]);

  const exercises = useMemo(() => mergeExercises(custom), [custom]);

  return { exercises, custom, loading };
}
