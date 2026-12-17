import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Sparkles, Loader2 } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { errMsg } from '../api.js';
import { ErrorBox } from '../components/ui.jsx';

function Form({ mode }) {
  const { user, login, register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/dashboard" replace />;
  const reg = mode === 'register';
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await (reg ? register(f) : login({ email: f.email, password: f.password })); nav('/dashboard'); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6 fade">
        <Link to="/" className="flex items-center justify-center gap-2 font-semibold"><Sparkles className="h-5 w-5 text-accent" />RepoSage</Link>
        <h1 className="text-center text-lg font-semibold">{reg ? 'Create your account' : 'Welcome back'}</h1>
        <ErrorBox>{err}</ErrorBox>
        {reg && <input className="input" placeholder="Name" value={f.name} onChange={set('name')} required minLength={2} />}
        <input className="input" type="email" placeholder="Email" value={f.email} onChange={set('email')} required />
        <input className="input" type="password" placeholder="Password (min 8 characters)" value={f.password} onChange={set('password')} required minLength={reg ? 8 : 1} />
        <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{reg ? 'Sign up' : 'Log in'}</button>
        <p className="text-center text-sm text-muted">{reg ? <>Have an account? <Link className="text-accent" to="/login">Log in</Link></> : <>New here? <Link className="text-accent" to="/register">Create an account</Link></>}</p>
      </form>
    </div>
  );
}
export const Login = () => <Form mode="login" />;
export const Register = () => <Form mode="register" />;
