import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { HOURLY_TARGET } from '../lib/format.js';

export function AuthShell({ children }) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
      <aside className="lg:w-[54%] bg-navy text-white px-8 py-10 sm:px-14 lg:px-16 lg:py-12 flex flex-col justify-between gap-12">
        <p className="text-xl font-bold tracking-tight">AgentTrack</p>

        <div className="max-w-xl">
          <h1 className="text-4xl sm:text-5xl font-bold leading-[1.08] tracking-tight">
            Four hours. Fifty-two emails.
          </h1>
          <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-md">
            Report your shift, see your hours as they add up, and follow every
            approval.
          </p>

          <div className="mt-10 flex flex-wrap gap-2.5" aria-hidden="true">
            {[0, 1, 2, 3].map((hour) => (
              <div key={hour} className="flex gap-1">
                {Array.from({ length: HOURLY_TARGET }).map((_, idx) => (
                  <span
                    key={idx}
                    className="h-11 w-2 rounded-[2px] bg-productive-bright"
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-400">Company ABC customer support</p>
      </aside>

      <main className="flex-1 flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/admin' : '/agent', { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h2 className="text-2xl font-bold text-ink">Sign in</h2>

      {error && (
        <div className="mt-4 rounded-xl border border-waste/25 bg-waste-soft/50 px-3.5 py-2.5 text-sm text-waste">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-ink"
          >
            Work email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-ink"
          >
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="mt-2 w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
        >
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <p className="mt-5 text-sm text-muted leading-relaxed">
        New agent?{' '}
        <Link
          to="/register"
          className="font-medium text-brand underline underline-offset-2 hover:text-brand-hover"
        >
          Create an account
        </Link>
        . An admin activates it before you can sign in.
      </p>
    </AuthShell>
  );
}
