import { useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useSessions } from '../hooks/useSessions';
import { useSubjects } from '../hooks/useSubjects';
import { useSources } from '../hooks/useSources';
import SubjectSelect from '../components/SubjectSelect';
import SourceSelect from '../components/SourceSelect';
import { inputBase } from '../lib/ui';
import { deleteSession } from '../lib/db';
import { formatDateTime, formatDuration } from '../lib/time';
import { buildSubjectColorMap, FALLBACK_COLOR } from '../lib/colors';
import { SESSION_TYPE_SHORT, typeHasQuestions } from '../types';

export default function History() {
  const { user } = useAuth();
  const { sessions, loading } = useSessions();
  const { subjects } = useSubjects();
  const { sources } = useSources();

  const [subjectId, setSubjectId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const subjectName = (id?: string) => subjects.find((s) => s.id === id)?.name ?? '-';
  const sourceName = (id?: string) => sources.find((s) => s.id === id)?.name ?? '-';
  const colorMap = useMemo(() => buildSubjectColorMap(subjects), [subjects]);
  const subjectColor = (id?: string) => (id ? colorMap[id] || FALLBACK_COLOR : FALLBACK_COLOR);

  const filtered = useMemo(() => {
    return sessions.filter((s) => {
      if (subjectId && s.subjectId !== subjectId) return false;
      if (sourceId && s.sourceId !== sourceId) return false;
      const t = s.startedAt.toDate().getTime();
      if (from && t < new Date(from).getTime()) return false;
      if (to && t > new Date(`${to}T23:59:59`).getTime()) return false;
      return true;
    });
  }, [sessions, subjectId, sourceId, from, to]);

  const onDelete = async (id: string) => {
    if (!user) return;
    if (!confirm('Bu oturumu sil?')) return;
    await deleteSession(user.uid, id);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6 dark:text-slate-100">Geçmiş</h1>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <SubjectSelect subjects={subjects} value={subjectId} onChange={setSubjectId} includeAll />
        <SourceSelect sources={sources} value={sourceId} onChange={setSourceId} includeAll />
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className={`${inputBase} min-w-0`}
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className={`${inputBase} min-w-0`}
        />
      </div>

      {loading ? (
        <p className="text-slate-500 dark:text-slate-400">Yükleniyor…</p>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400">
          Kayıt yok.
        </div>
      ) : (
        <>
          {/* Masaüstü: tablo */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden dark:bg-slate-800 dark:border-slate-700">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-left dark:bg-slate-700/50 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-2">Tarih</th>
                  <th className="px-4 py-2">Tür</th>
                  <th className="px-4 py-2">Ders</th>
                  <th className="px-4 py-2">Kaynak</th>
                  <th className="px-4 py-2">Süre</th>
                  <th className="px-4 py-2">Soru/Doğru</th>
                  <th className="px-4 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700 dark:text-slate-200">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                    <td className="px-4 py-2 whitespace-nowrap">
                      {formatDateTime(s.startedAt.toDate())}
                      {s.atSchool ? (
                        <span className="ml-2 text-xs text-amber-700 dark:text-amber-300">(okulda)</span>
                      ) : s.entryMode === 'manual' && (
                        <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">(manuel)</span>
                      )}
                    </td>
                    <td className="px-4 py-2">{SESSION_TYPE_SHORT[s.type]}</td>
                    <td className="px-4 py-2">
                      <span className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: subjectColor(s.subjectId) }}
                        />
                        {subjectName(s.subjectId)}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      {s.sourceId ? sourceName(s.sourceId) : '-'}
                      {s.topicSourceId && ` + ${sourceName(s.topicSourceId)}`}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      {s.atSchool ? <span className="text-slate-400 dark:text-slate-500">—</span> : formatDuration(s.durationSec)}
                    </td>
                    <td className="px-4 py-2">
                      {typeHasQuestions(s.type)
                        ? `${s.correctCount ?? 0}/${s.questionCount ?? 0}`
                        : '-'}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button
                        onClick={() => onDelete(s.id)}
                        className="text-xs text-red-600 hover:underline dark:text-red-400"
                      >
                        Sil
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobil: kart listesi */}
          <ul className="md:hidden space-y-3">
            {filtered.map((s) => {
              const isQ = typeHasQuestions(s.type);
              const color = subjectColor(s.subjectId);
              return (
                <li
                  key={s.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 border-l-4 dark:bg-slate-800 dark:border-slate-700"
                  style={{ borderLeftColor: color }}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate dark:text-slate-100">
                          {subjectName(s.subjectId)}
                        </div>
                        {(s.sourceId || s.topicSourceId) && (
                          <div className="text-xs text-slate-500 truncate dark:text-slate-400">
                            {s.sourceId ? sourceName(s.sourceId) : '-'}
                            {s.topicSourceId && ` + ${sourceName(s.topicSourceId)}`}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full uppercase tracking-wide bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                      {SESSION_TYPE_SHORT[s.type]}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-sm text-slate-600 mb-2 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {s.atSchool ? '— süre yok' : formatDuration(s.durationSec)}
                    </span>
                    {isQ && (
                      <span className="text-slate-700 dark:text-slate-200">
                        {s.correctCount ?? 0}/{s.questionCount ?? 0} doğru
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
                    <span>
                      {formatDateTime(s.startedAt.toDate())}
                      {s.atSchool ? (
                        <span className="text-amber-700 dark:text-amber-300"> · okulda</span>
                      ) : s.entryMode === 'manual' && ' · manuel'}
                    </span>
                    <button
                      onClick={() => onDelete(s.id)}
                      className="text-red-600 hover:underline dark:text-red-400"
                    >
                      Sil
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
