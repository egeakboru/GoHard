import { useEffect, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { Tutor } from '../types';

export function useTutors() {
  const { user } = useAuth();
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setTutors([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'tutors'), orderBy('name'));
    const unsub = onSnapshot(q, (snap) => {
      setTutors(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tutor, 'id'>) })),
      );
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { tutors, loading };
}
