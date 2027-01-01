import { useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { AuthShell } from './LoginPage.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await register(name, email, password);
      setSuccess(
        data.message ||
          'Account created. An admin must activate it before you can sign in.'
      );
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h2 className="text-2xl font-bold text-ink">Create agent account</h2>
      <p className="mt-1.5 text-sm text-muted">
        New accounts stay pending until an admin activates them and sets your
        weekly off day and join date.
      </p>

      {error && (
        <div className="mt-4 rounded-xl border border-waste/25 bg-waste-soft/50 px-3.5 py-2.5 text-sm text-waste">
          {error}
        </div>
      )}

      {success ? (
        <div className="mt-6 rounded-2xl border border-teal-200 bg-teal-50 p-5 text-sm text-productive">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Registration submitted</p>
              <p className="mt-1 text-teal-800/90 leading-relaxed">{success}</p>
            </div>
          </div>
          <Link
            to="/login"
            className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="register-name"
              className="block text-sm font-medium text-ink"
            >
              Full name
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jennifer Smith"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-sm font-medium text-ink"
            >
              Work email
            </label>
            <input
              id="register-email"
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
              htmlFor="register-password"
              className="block text-sm font-medium text-ink"
            >
              Password
            </label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-2 w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Creating account...' : 'Create account'}
          </button>
        </form>
      )}

      <p className="mt-5 text-sm text-muted">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-medium text-brand underline underline-offset-2 hover:text-brand-hover"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
