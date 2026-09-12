import { useEffect, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { Exam } from '../types';

// Denemeler yeniden eskiye; grafik tarafında kronolojik sıraya çevriliyor.
export function useExams() {
  const { user } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setExams([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'exams'), orderBy('takenAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setExams(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Exam, 'id'>) })));
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { exams, loading };
}
