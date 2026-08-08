import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { db } from '../firebase';
import type { WeeklyGoals } from '../types';

export function useWeeklyGoals() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<WeeklyGoals | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setGoals(null);
      setLoading(false);
      return;
    }
    const ref = doc(db, 'users', user.uid, 'settings', 'weeklyGoals');
    const unsub = onSnapshot(ref, (snap) => {
      if (snap.exists()) {
        setGoals(snap.data() as WeeklyGoals);
      } else {
        setGoals(null);
      }
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { goals, loading };
}
