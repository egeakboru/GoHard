import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { db } from '../firebase';
import { DEFAULT_STATS_SETTINGS, type StatsSettings } from '../types';

/** Okul/dershane ders süresi ve istatistik renkleri; kayıt yoksa varsayılanlar. */
export function useStatsSettings() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<StatsSettings>(DEFAULT_STATS_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setSettings(DEFAULT_STATS_SETTINGS);
      setLoading(false);
      return;
    }
    const ref = doc(db, 'users', user.uid, 'settings', 'statsDisplay');
    const unsub = onSnapshot(ref, (snap) => {
      const stored = snap.exists() ? (snap.data() as Partial<StatsSettings>) : {};
      setSettings({ ...DEFAULT_STATS_SETTINGS, ...stored });
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { settings, loading };
}
