import { useEffect, useMemo, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { EventTemplate } from '../types';

export function useEventTemplates() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<EventTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setTemplates([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'eventTemplates'), orderBy('name', 'asc'));
    const unsub = onSnapshot(q, (snap) => {
      setTemplates(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventTemplate, 'id'>) })),
      );
      setLoading(false);
    });
    return unsub;
  }, [user]);

  const templatesById = useMemo(() => {
    const map: Record<string, EventTemplate> = {};
    templates.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [templates]);

  return { templates, templatesById, loading };
}
