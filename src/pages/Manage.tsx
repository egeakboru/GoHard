import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmailAuthProvider, linkWithCredential, updatePassword } from 'firebase/auth';
import { useAuth } from '../auth/AuthContext';
import HistoryPanel from '../components/history/HistoryPanel';
import LibrarySection from '../components/manage/LibrarySection';
import { inputBase, pressable, focusRing } from '../lib/ui';

type ManageTab = 'history' | 'library' | 'account';

const TABS: { value: ManageTab; label: string; short?: string }[] = [
  { value: 'history', label: 'Geçmiş' },
  { value: 'library', label: 'Dersler ve kaynaklar', short: 'Dersler' },
  { value: 'account', label: 'Hesap' },
];

function parseTab(value: string | null): ManageTab {
  return value === 'library' || value === 'account' ? value : 'history';
}

/**
 * Yönet: geçmiş, ders/kaynak/hoca tanımları ve hesap. Geçmiş ayrı bir sayfa
 * değil, buranın ilk sekmesi. Sekme adreste tutulur (/manage?tab=library):
 * kayıttan sonra doğrudan geçmişe dönülür, yenileyince aynı sekme açılır.
 */
export default function Manage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get('tab'));

  if (!user) return null;

  const selectTab = (next: ManageTab) => setParams({ tab: next }, { replace: true });

  // Sekmeler arasında ok tuşlarıyla gezinme (WAI-ARIA sekme deseni).
  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const step = e.key === 'ArrowRight' ? 1 : TABS.length - 1;
    const next = TABS[(index + step) % TABS.length].value;
    selectTab(next);
    document.getElementById(`manage-tab-${next}`)?.focus();
  };

  const hasPassword = user.providerData.some((p) => p.providerId === 'password');

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-4 dark:text-slate-100">Yönet</h1>

      <div
        role="tablist"
        aria-label="Yönet bölümleri"
        className="flex gap-1 rounded-xl bg-slate-100 p-1 w-full sm:w-auto sm:inline-flex dark:bg-slate-800"
      >
        {TABS.map((t, i) => {
          const selected = tab === t.value;
          return (
            <button
              key={t.value}
              id={`manage-tab-${t.value}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="manage-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => selectTab(t.value)}
              onKeyDown={(e) => onTabKeyDown(e, i)}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-medium ${pressable} ${focusRing} ${
                selected
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {t.short ? (
                <>
                  <span className="sm:hidden">{t.short}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                </>
              ) : (
                t.label
              )}
            </button>
          );
        })}
      </div>

      <div
        id="manage-panel"
        role="tabpanel"
        aria-labelledby={`manage-tab-${tab}`}
        className="mt-6"
      >
        {tab === 'history' && <HistoryPanel />}
        {tab === 'library' && <LibrarySection />}
        {tab === 'account' && (
          <AccountSection hasPassword={hasPassword} userEmail={user.email ?? ''} />
        )}
      </div>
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
