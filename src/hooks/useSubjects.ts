import { useEffect, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { Subject } from '../types';

export function useSubjects() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setSubjects([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'subjects'), orderBy('name'));
    const unsub = onSnapshot(q, (snap) => {
      setSubjects(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Subject, 'id'>) })),
      );
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { subjects, loading };
}
