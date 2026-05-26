import { useEffect, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { Session } from '../types';

export function useSessions() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setSessions([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'sessions'), orderBy('startedAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setSessions(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Session, 'id'>) })),
      );
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { sessions, loading };
}
