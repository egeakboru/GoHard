import { useEffect, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { Source } from '../types';

export function useSources() {
  const { user } = useAuth();
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setSources([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'sources'), orderBy('name'));
    const unsub = onSnapshot(q, (snap) => {
      setSources(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Source, 'id'>) })),
      );
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { sources, loading };
}
