import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Command, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { PasswordField } from '../components/PasswordField';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [verificationNeeded, setVerificationNeeded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ organizationName: '', name: '', email: '', password: '' });
  if (user) return <Navigate to="/" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setNotice(''); setVerificationNeeded(false); setBusy(true);
    try {
      if (mode === 'login') { await login(form.email, form.password); navigate('/'); }
      else { await register(form); setNotice('Workspace created. Check your email for the verification link before signing in.'); }
    } catch (err: any) {
      setError(err?.response?.data?.error?.message ?? 'Unable to continue. Please try again.');
      setVerificationNeeded(err?.response?.data?.error?.code === 'EMAIL_NOT_VERIFIED');
    } finally { setBusy(false); }
  }

  async function resendVerification() { setBusy(true); setError(''); setNotice(''); try { const response = await api.post('/auth/resend-verification', { email: form.email }, { headers: { 'X-Requested-With': 'XMLHttpRequest' } }); setNotice(response.data.data.message); } catch { setError('Unable to send verification email. Please try again later.'); } finally { setBusy(false); } }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden overflow-hidden bg-[#2E5A54] p-14 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full border border-white/10"/><div className="absolute -bottom-40 -left-28 h-[520px] w-[520px] rounded-full border border-white/10"/>
        <div className="relative flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-white/10"><Command size={21}/></div><span className="font-display text-2xl font-black italic tracking-tight">NEXUS.</span></div>
        <div className="relative max-w-xl"><div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-[#DCE9E6]"><span className="h-1.5 w-1.5 rounded-full bg-[#DCE9E6]"/> CUSTOMER INTELLIGENCE, REIMAGINED</div><h1 className="font-display text-5xl font-bold leading-[1.12] tracking-tight">Build stronger relationships.<br/><span className="text-[#DCE9E6]">Grow with clarity.</span></h1><p className="mt-6 max-w-md text-sm leading-7 text-white/65">A calmer way to understand your customers, focus your team, and move every opportunity forward.</p></div>
        <div className="relative flex items-center gap-2 text-xs text-white/50"><ShieldCheck size={15}/> Secure workspace access</div>
      </section>
      <section className="flex items-center justify-center bg-[#EBF0EC] px-5 py-12 sm:px-10">
        <div className="w-full max-w-[460px] rounded-2xl border border-line bg-white p-6 shadow-soft sm:p-9">
          <div className="mb-10 flex items-center gap-3 lg:hidden"><div className="grid h-10 w-10 place-items-center rounded-xl bg-sage-600 text-white"><Command size={21}/></div><span className="font-display text-2xl font-black italic tracking-tight">NEXUS.</span></div>
          <div className="mb-8"><div className="mb-3 text-xs font-bold uppercase tracking-[.16em] text-sage-600">{mode === 'login' ? 'WELCOME BACK' : 'GET STARTED'}</div><h2 className="font-display text-3xl font-extrabold tracking-tight">{mode === 'login' ? 'Sign in to Nexus' : 'Create your workspace'}</h2><p className="mt-2 text-sm text-muted">{mode === 'login' ? 'Enter your details to access your workspace.' : 'Start organizing your customer relationships.'}</p></div>
          <form onSubmit={submit} className="space-y-4">
            {mode === 'register' && <><Field label="Organization name" value={form.organizationName} onChange={(v) => setForm({...form, organizationName:v})} placeholder="Acme Studio" required/><Field label="Your name" value={form.name} onChange={(v) => setForm({...form, name:v})} placeholder="Alex Morgan" required/></>}
            <Field label="Work email" type="email" value={form.email} onChange={(v) => setForm({...form, email:v})} placeholder="you@company.com" required/>
            <PasswordField label="Password" value={form.password} onChange={(e) => setForm({...form, password:e.target.value})} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 12 : undefined} placeholder={mode === 'register' ? 'At least 12 characters' : 'Enter your password'} required/>
            {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{notice}</div>}
            {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</div>}
            {verificationNeeded && <button type="button" onClick={resendVerification} disabled={busy} className="w-full rounded-xl border border-sage-200 py-3 text-xs font-bold text-sage-700 disabled:opacity-50">Resend verification email</button>}
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-sage-700 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#234742] disabled:opacity-60">{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create workspace'} <ArrowRight size={16}/></button>
          </form>
          {mode === 'login' && <p className="mt-3 text-right text-xs"><Link className="font-semibold text-sage-700 hover:underline" to="/forgot-password">Forgot password?</Link></p>}
          <p className="mt-7 text-center text-sm text-muted">{mode === 'login' ? "Don't have an account?" : 'Already have an account?'} <Link className="font-bold text-sage-700 hover:underline" to={mode === 'login' ? '/register' : '/login'}>{mode === 'login' ? 'Create workspace' : 'Sign in'}</Link></p>
          <p className="mt-12 text-center text-[10px] text-muted">By continuing, you agree to your organization's access and data policies.</p>
        </div>
      </section>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type='text', required=false }: { label:string; value:string; onChange:(v:string)=>void; placeholder:string; type?:string; required?:boolean }) {
  return <label className="block"><span className="mb-2 block text-xs font-bold text-ink">{label}</span><input required={required} type={type} value={value} onChange={(e)=>onChange(e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm outline-none transition placeholder:text-[#858E83] focus:border-sage-500 focus:ring-4 focus:ring-sage-50"/></label>;
}
