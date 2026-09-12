import { useEffect, useState } from 'react';
import { onSnapshot, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { ActivityGoal } from '../types';

/**
 * Hedef tanımları. Seri (streak) burada saklanmaz, log'lardan türetilir —
 * denormalize edilmiş bir sayaç tutarsızlığın en hızlı kaynağıdır.
 */
export function useActivityGoals() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<ActivityGoal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setGoals([]);
      setLoading(false);
      return;
    }
    const unsub = onSnapshot(query(userCol(user.uid, 'activityGoals')), (snap) => {
      setGoals(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityGoal, 'id'>) })),
      );
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { goals, loading };
}
