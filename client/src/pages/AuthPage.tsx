import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ErrorBox } from '../components/ui';
import { useAuth } from '../lib/auth';

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { authenticate, notice } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const signup = mode === 'signup';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError('');
    try {
      await authenticate(signup ? '/signup' : '/login', body);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      {/* key resets the form and its error when switching modes */}
      <form key={mode} onSubmit={submit} className="card w-full max-w-sm space-y-3 p-6">
        <h1 className="text-xl font-semibold">{signup ? 'Create your account' : 'Log in'}</h1>
        {notice && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}
        {error && <ErrorBox message={error} />}
        {signup && (
          <label className="block text-sm">
            Name
            <input className="field mt-1" name="name" required maxLength={80} autoComplete="name" />
          </label>
        )}
        <label className="block text-sm">
          Email
          <input className="field mt-1" name="email" type="email" required autoComplete="email" />
        </label>
        <div className="text-sm">
          <label htmlFor="password">Password</label>
          <div className="relative mt-1">
            <input
              id="password"
              className="field pr-16"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={signup ? 8 : 1}
              autoComplete={signup ? 'new-password' : 'current-password'}
            />
            {/* type="button" so that clicking it does not submit the form */}
            <button
              type="button"
              className="absolute inset-y-0 right-0 cursor-pointer px-3 font-medium text-indigo-600"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-controls="password"
              onClick={() => setShowPassword((shown) => !shown)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>
        <button className="btn w-full" disabled={busy}>
          {busy ? 'Please wait…' : signup ? 'Sign up' : 'Log in'}
        </button>
        <p className="text-center text-sm text-slate-500">
          {signup ? 'Already registered? ' : 'New here? '}
          <Link className="text-indigo-600 hover:underline" to={signup ? '/login' : '/signup'} onClick={() => (setError(''), setShowPassword(false))}>
            {signup ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </form>
    </main>
  );
}
