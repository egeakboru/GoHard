import { useState } from 'react';
import { EmailAuthProvider, linkWithCredential, updatePassword } from 'firebase/auth';
import { useAuth } from '../auth/AuthContext';
import { useSubjects } from '../hooks/useSubjects';
import { useSources } from '../hooks/useSources';
import { useTutors } from '../hooks/useTutors';
import {
  addSource,
  addSubject,
  addTutor,
  deleteSource,
  deleteSubject,
  deleteTutor,
  updateSubjectColor,
  updateTutorColor,
} from '../lib/db';
import SubjectSelect from '../components/SubjectSelect';
import ColorPicker from '../components/ColorPicker';
import { paletteAt } from '../lib/colors';
import { inputBase } from '../lib/ui';

export default function Manage() {
  const { user } = useAuth();
  const { subjects } = useSubjects();
  const { sources } = useSources();

  const [subjectName, setSubjectName] = useState('');
  const [subjectColor, setSubjectColor] = useState(paletteAt(0));
  const [sourceName, setSourceName] = useState('');
  const [sourceSubjectId, setSourceSubjectId] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  // Yeni eklenecek dersin varsayılan rengi: mevcut ders sayısına göre paletten sırayla.
  const nextDefaultColor = paletteAt(subjects.length);

  const onAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) return;
    try {
      await addSubject(user.uid, subjectName, subjectColor);
      setSubjectName('');
      setSubjectColor(paletteAt(subjects.length + 1));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Hata');
    }
  };

  const onChangeSubjectColor = async (id: string, color: string) => {
    try {
      await updateSubjectColor(user.uid, id, color);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Hata');
    }
  };

  // Yeni ders alanı boşken varsayılanı güncel tut
  if (!subjectName && subjectColor !== nextDefaultColor) {
    // (lazım değil ama UX için: yine de override etmiyoruz, sade bırakıyoruz)
  }

  const onAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceName.trim()) return;
    try {
      await addSource(user.uid, sourceName, sourceSubjectId || undefined);
      setSourceName('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Hata');
    }
  };

  const onDeleteSubject = async (id: string, name: string) => {
    if (!confirm(`"${name}" dersini silmek istiyor musun? (Kayıtlı oturumlar etkilenmez.)`)) return;
    await deleteSubject(user.uid, id);
  };

  const onDeleteSource = async (id: string, name: string) => {
    if (!confirm(`"${name}" kaynağını silmek istiyor musun?`)) return;
    await deleteSource(user.uid, id);
  };

  const hasPassword = user.providerData.some((p) => p.providerId === 'password');

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-2xl font-bold dark:text-slate-100">Ders ve Kaynak Yönetimi</h1>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="grid md:grid-cols-2 gap-6">
        <section className="min-w-0 bg-white border border-slate-200 rounded-2xl p-6 dark:bg-slate-800 dark:border-slate-700">
          <h2 className="text-lg font-semibold mb-4 dark:text-slate-100">Dersler</h2>
          <form onSubmit={onAddSubject} className="flex gap-2 mb-4 items-center">
            <ColorPicker value={subjectColor} onChange={setSubjectColor} label="Ders rengi" />
            <input
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="ör. Matematik"
              className={`${inputBase} flex-1`}
            />
            <button className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900">
              Ekle
            </button>
          </form>
          <ul className="divide-y divide-slate-100 dark:divide-slate-700">
            {subjects.length === 0 && (
              <li className="text-sm text-slate-500 py-3 dark:text-slate-400">Henüz yok.</li>
            )}
            {subjects.map((s, idx) => {
              const currentColor = s.color || paletteAt(idx);
              return (
                <li key={s.id} className="flex items-center gap-3 py-2 dark:text-slate-200">
                  <ColorPicker
                    value={currentColor}
                    onChange={(c) => onChangeSubjectColor(s.id, c)}
                    size="sm"
                    label={`${s.name} rengini değiştir`}
                  />
                  <span className="flex-1 min-w-0 break-words">{s.name}</span>
                  <button
                    onClick={() => onDeleteSubject(s.id, s.name)}
                    className="shrink-0 rounded text-xs text-red-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50 dark:text-red-400"
                  >
                    Sil
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="min-w-0 bg-white border border-slate-200 rounded-2xl p-6 dark:bg-slate-800 dark:border-slate-700">
          <h2 className="text-lg font-semibold mb-4 dark:text-slate-100">Kaynaklar</h2>
          <form onSubmit={onAddSource} className="space-y-2 mb-4">
            <input
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="ör. 3Lü Matematik"
              className={inputBase}
            />
            <SubjectSelect
              subjects={subjects}
              value={sourceSubjectId}
              onChange={setSourceSubjectId}
              includeAll
            />
            <button className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 rounded-lg transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900">
              Kaynak Ekle
            </button>
          </form>
          <ul className="divide-y divide-slate-100 dark:divide-slate-700">
            {sources.length === 0 && (
              <li className="text-sm text-slate-500 py-3 dark:text-slate-400">Henüz yok.</li>
            )}
            {sources.map((s) => {
              const subj = subjects.find((x) => x.id === s.subjectId);
              return (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2 dark:text-slate-200">
                  <span className="flex-1 min-w-0 break-words">
                    {s.name}
                    {subj && (
                      <span className="text-xs text-slate-500 ml-2 dark:text-slate-400">
                        · {subj.name}
                      </span>
                    )}
                  </span>
                  <button
                    onClick={() => onDeleteSource(s.id, s.name)}
                    className="shrink-0 rounded text-xs text-red-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50 dark:text-red-400"
                  >
                    Sil
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <TutorsSection />

      <AccountSection hasPassword={hasPassword} userEmail={user.email ?? ''} />
    </div>
  );
}

function TutorsSection() {
  const { user } = useAuth();
  const { tutors } = useTutors();
  const [name, setName] = useState('');
  const [color, setColor] = useState(paletteAt(0));
  const [err, setErr] = useState<string | null>(null);

  if (!user) return null;

  const onAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await addTutor(user.uid, name, color);
      setName('');
      setColor(paletteAt(tutors.length + 1));
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Hata');
    }
  };

  const onChangeColor = async (id: string, c: string) => {
    try {
      await updateTutorColor(user.uid, id, c);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Hata');
    }
  };

  const onDelete = async (id: string, n: string) => {
    if (!confirm(`"${n}" hocasını silmek istiyor musun? (Kayıtlı oturumlar etkilenmez.)`)) return;
    await deleteTutor(user.uid, id);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-6 dark:bg-slate-800 dark:border-slate-700">
      <h2 className="text-lg font-semibold mb-1 dark:text-slate-100">Hocalar</h2>
      <p className="text-sm text-slate-500 mb-4 dark:text-slate-400">
        Özel ders oturumlarında bağlanır. Sadece "Özel Ders" türünde seçilir.
      </p>
      {err && <p className="text-sm text-red-600 dark:text-red-400 mb-2">{err}</p>}

      <form onSubmit={onAdd} className="flex gap-2 mb-4 items-center">
        <ColorPicker value={color} onChange={setColor} label="Hoca rengi" />
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="ör. Ahmet Hoca"
          className={`${inputBase} flex-1`}
        />
        <button className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900">
          Ekle
        </button>
      </form>

      <ul className="divide-y divide-slate-100 dark:divide-slate-700">
        {tutors.length === 0 && (
          <li className="text-sm text-slate-500 py-3 dark:text-slate-400">Henüz yok.</li>
        )}
        {tutors.map((t, idx) => {
          const c = t.color || paletteAt(idx);
          return (
            <li key={t.id} className="flex items-center gap-3 py-2 dark:text-slate-200">
              <ColorPicker
                value={c}
                onChange={(nc) => onChangeColor(t.id, nc)}
                size="sm"
                label={`${t.name} rengini değiştir`}
              />
              <span className="flex-1 min-w-0 break-words">{t.name}</span>
              <button
                onClick={() => onDelete(t.id, t.name)}
                className="shrink-0 text-xs text-red-600 hover:underline dark:text-red-400"
              >
                Sil
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AccountSection({ hasPassword, userEmail }: { hasPassword: boolean; userEmail: string }) {
  const { user } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (password.length < 6) {
      setMsg({ kind: 'err', text: 'Şifre en az 6 karakter olmalı.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      if (hasPassword) {
        await updatePassword(user, password);
        setMsg({ kind: 'ok', text: 'Şifre güncellendi.' });
      } else {
        const cred = EmailAuthProvider.credential(userEmail, password);
        await linkWithCredential(user, cred);
        setMsg({
          kind: 'ok',
          text: `Şifre eklendi. Bu email + şifreyle de giriş yapılabilir: ${userEmail}`,
        });
      }
      setPassword('');
    } catch (e) {
      const m = e instanceof Error ? e.message : 'Hata';
      let friendly = m;
      if (m.includes('requires-recent-login')) friendly = 'Güvenlik için tekrar giriş yapman gerek. Çıkış yapıp tekrar gir.';
      else if (m.includes('weak-password')) friendly = 'Şifre çok zayıf (en az 6 karakter).';
      else if (m.includes('provider-already-linked')) friendly = 'Hesabında zaten şifre var.';
      setMsg({ kind: 'err', text: friendly });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-6 dark:bg-slate-800 dark:border-slate-700">
      <h2 className="text-lg font-semibold mb-1 dark:text-slate-100">Hesap</h2>
      <p className="text-sm text-slate-500 mb-4 dark:text-slate-400">
        {hasPassword
          ? 'Şifreni değiştirebilirsin.'
          : 'Şifre ekle. Google ile girişin yanı sıra bu email + şifreyle de aynı hesaba girilebilir.'}
      </p>
      <p className="text-sm text-slate-700 mb-3 dark:text-slate-300">
        Email: <strong className="dark:text-slate-100">{userEmail || '-'}</strong>
      </p>
      <form onSubmit={onSubmit} className="flex gap-2 max-w-md">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={hasPassword ? 'Yeni şifre' : 'Şifre belirle'}
          minLength={6}
          required
          className={`${inputBase} flex-1`}
        />
        <button
          disabled={busy}
          className="bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white px-4 rounded-lg transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
        >
          {busy ? '…' : hasPassword ? 'Güncelle' : 'Şifre Ekle'}
        </button>
      </form>
      {msg && (
        <p
          className={`mt-3 text-sm ${
            msg.kind === 'ok'
              ? 'text-green-700 dark:text-green-400'
              : 'text-red-600 dark:text-red-400'
          }`}
        >
          {msg.text}
        </p>
      )}
    </section>
  );
}
