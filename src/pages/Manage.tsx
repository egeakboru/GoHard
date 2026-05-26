import { useState } from 'react';
import { EmailAuthProvider, linkWithCredential, updatePassword } from 'firebase/auth';
import { useAuth } from '../auth/AuthContext';
import { useSubjects } from '../hooks/useSubjects';
import { useSources } from '../hooks/useSources';
import {
  addSource,
  addSubject,
  deleteSource,
  deleteSubject,
  updateSubjectColor,
} from '../lib/db';
import SubjectSelect from '../components/SubjectSelect';
import ColorPicker from '../components/ColorPicker';
import { paletteAt } from '../lib/colors';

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
        <section className="bg-white border border-slate-200 rounded-2xl p-6 dark:bg-slate-800 dark:border-slate-700">
          <h2 className="text-lg font-semibold mb-4 dark:text-slate-100">Dersler</h2>
          <form onSubmit={onAddSubject} className="flex gap-2 mb-4 items-center">
            <ColorPicker value={subjectColor} onChange={setSubjectColor} label="Ders rengi" />
            <input
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="ör. Matematik"
              className="flex-1 border border-slate-300 rounded-lg px-3 py-2 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            <button className="bg-brand-500 hover:bg-brand-600 text-white px-4 py-2 rounded-lg">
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
                  <span className="flex-1">{s.name}</span>
                  <button
                    onClick={() => onDeleteSubject(s.id, s.name)}
                    className="text-xs text-red-600 hover:underline dark:text-red-400"
                  >
                    Sil
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-6 dark:bg-slate-800 dark:border-slate-700">
          <h2 className="text-lg font-semibold mb-4 dark:text-slate-100">Kaynaklar</h2>
          <form onSubmit={onAddSource} className="space-y-2 mb-4">
            <input
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="ör. 3Lü Matematik"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            <SubjectSelect
              subjects={subjects}
              value={sourceSubjectId}
              onChange={setSourceSubjectId}
              includeAll
            />
            <button className="w-full bg-brand-500 hover:bg-brand-600 text-white py-2 rounded-lg">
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
                <li key={s.id} className="flex items-center justify-between py-2 dark:text-slate-200">
                  <span>
                    {s.name}
                    {subj && (
                      <span className="text-xs text-slate-500 ml-2 dark:text-slate-400">
                        · {subj.name}
                      </span>
                    )}
                  </span>
                  <button
                    onClick={() => onDeleteSource(s.id, s.name)}
                    className="text-xs text-red-600 hover:underline dark:text-red-400"
                  >
                    Sil
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <AccountSection hasPassword={hasPassword} userEmail={user.email ?? ''} />
    </div>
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
          : 'Şifre ekle — Google ile girişin yanı sıra bu email + şifreyle de aynı hesaba girilebilir.'}
      </p>
      <p className="text-sm text-slate-700 mb-3 dark:text-slate-300">
        Email: <strong className="dark:text-slate-100">{userEmail || '—'}</strong>
      </p>
      <form onSubmit={onSubmit} className="flex gap-2 max-w-md">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={hasPassword ? 'Yeni şifre' : 'Şifre belirle'}
          minLength={6}
          required
          className="flex-1 border border-slate-300 rounded-lg px-3 py-2 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        <button
          disabled={busy}
          className="bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white px-4 rounded-lg"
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
