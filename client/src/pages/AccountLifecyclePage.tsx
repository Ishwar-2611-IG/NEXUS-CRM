import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { PasswordField } from '../components/PasswordField';
export function AccountLifecyclePage({ mode }: { mode: 'verify' | 'forgot' | 'reset' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const token =
    new URLSearchParams(location.hash.replace(/^#/, '')).get('token') ||
    new URLSearchParams(location.search).get('token') ||
    '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const headers = { 'X-Requested-With': 'XMLHttpRequest' };
      if (mode === 'verify') {
        const r = await api.post('/auth/verify-email', { token }, { headers });
        setMessage(r.data.data.message);
      } else if (mode === 'forgot') {
        const r = await api.post('/auth/forgot-password', { email }, { headers });
        setMessage(r.data.data.message);
      } else {
        const r = await api.post('/auth/reset-password', { token, password }, { headers });
        setMessage(r.data.data.message);
        setTimeout(() => navigate('/login'), 1200);
      }
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Unable to complete this request.');
    } finally {
      setBusy(false);
    }
  }
  const title =
    mode === 'verify'
      ? 'Verify your email'
      : mode === 'forgot'
        ? 'Reset your password'
        : 'Choose a new password';
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-5">
      <section className="w-full max-w-md rounded-[28px] border border-line bg-white p-8 shadow-soft">
        <p className="text-xs font-bold uppercase tracking-widest text-sage-700">NEXUS CRM</p>
        <h1 className="mt-3 font-display text-2xl font-extrabold">{title}</h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === 'forgot' && (
            <input
              aria-label="Work email"
              autoComplete="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Work email"
              className="w-full rounded-xl border border-line px-4 py-3 text-sm"
            />
          )}
          {mode === 'reset' && (
            <PasswordField
              label="New password"
              autoComplete="new-password"
              required
              minLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password (12+ characters)"
            />
          )}
          {mode !== 'forgot' && !token && (
            <p role="alert">Open the link in your account email to continue.</p>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="text-sm text-emerald-700">
              {message}
            </p>
          )}
          <button
            disabled={busy || (mode !== 'forgot' && !token)}
            className="w-full rounded-xl bg-sage-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {busy
              ? 'Please wait…'
              : mode === 'verify'
                ? 'Verify email'
                : mode === 'forgot'
                  ? 'Send reset link'
                  : 'Update password'}
          </button>
        </form>
        <p className="mt-6 text-sm text-muted">
          <Link to="/login" className="font-semibold text-sage-700">
            Back to sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
