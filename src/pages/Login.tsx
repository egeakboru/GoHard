import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import ThemeToggle from '../components/ThemeToggle';
import { inputBase, pressable, focusRingNeutral } from '../lib/ui';

type Mode = 'signin' | 'signup';

function friendlyError(message: string): string {
  if (message.includes('invalid-credential') || message.includes('wrong-password') || message.includes('user-not-found')) {
    return 'Email veya şifre hatalı.';
  }
  if (message.includes('email-already-in-use')) {
    return 'Bu email zaten kayıtlı. "Giriş yap" sekmesinden gir.';
  }
  if (message.includes('weak-password')) {
    return 'Şifre çok zayıf (en az 6 karakter olmalı).';
  }
  if (message.includes('invalid-email')) {
    return 'Geçerli bir email adresi gir.';
  }
  if (message.includes('popup-closed-by-user')) {
    return 'Giriş penceresi kapatıldı.';
  }
  return message;
}

export default function Login() {
  const { user, loading, signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center text-slate-500 bg-slate-50 dark:bg-slate-900 dark:text-slate-400">
        Yükleniyor…
      </div>
    );
  }
  if (user) return <Navigate to="/" replace />;

  const onGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : 'Giriş başarısız'));
    } finally {
      setBusy(false);
    }
  };

  const onEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password);
      }
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : 'Hata'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center px-4 bg-slate-50 dark:bg-slate-900 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-8 dark:bg-slate-800 dark:border-slate-700">
        <h1 className="text-3xl font-bold mb-2 text-center dark:text-slate-100">GoHard</h1>
        <p className="text-slate-500 mb-6 text-center dark:text-slate-400">
          Çalışma oturumlarını takip et.
        </p>

        <button
          onClick={onGoogle}
          disabled={busy}
          className={`w-full bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 text-slate-800 font-medium py-3 rounded-xl ${pressable} ${focusRingNeutral} flex items-center justify-center gap-2 dark:bg-slate-700 dark:border-slate-600 dark:hover:bg-slate-600 dark:text-slate-100`}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
            <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.61z" />
            <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18z" />
            <path fill="#FBBC05" d="M3.97 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.17.29-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l3.01-2.33z" />
            <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 9 0 9 9 0 0 0 .96 4.96l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
          </svg>
          Google ile devam et
        </button>

        <div className="flex items-center gap-3 my-5">
          <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
          <span className="text-xs text-slate-400 uppercase tracking-wide dark:text-slate-500">
            veya
          </span>
          <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
        </div>

        <div className="grid grid-cols-2 gap-1 mb-4 bg-slate-100 p-1 rounded-lg dark:bg-slate-700">
          <button
            onClick={() => setMode('signin')}
            className={`py-2 rounded-md text-sm font-medium ${pressable} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 ${
              mode === 'signin'
                ? 'bg-white shadow-sm text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Giriş Yap
          </button>
          <button
            onClick={() => setMode('signup')}
            className={`py-2 rounded-md text-sm font-medium ${pressable} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 ${
              mode === 'signup'
                ? 'bg-white shadow-sm text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Kayıt Ol
          </button>
        </div>

        <form onSubmit={onEmailSubmit} className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
            className={inputBase}
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Şifre (en az 6 karakter)"
            required
            minLength={6}
            className={inputBase}
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-xl transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            {busy ? 'Bekleyiniz…' : mode === 'signin' ? 'Giriş Yap' : 'Kayıt Ol'}
          </button>
        </form>

        {error && <p className="mt-4 text-sm text-red-600 text-center dark:text-red-400">{error}</p>}

        {mode === 'signup' && (
          <p className="mt-4 text-xs text-slate-500 text-center dark:text-slate-400">
            Bu hesabı oluşturduktan sonra aynı email + şifreyle başka cihazlardan giriş yapan herkes aynı veriyi görür.
          </p>
        )}
      </div>
    </div>
  );
}
