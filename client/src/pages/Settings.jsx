import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import api, { errMsg } from '../api.js';
import { ErrorBox } from '../components/ui.jsx';

export default function Settings() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name); const [token, setToken] = useState('');
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const save = async (body, ok) => {
    setErr(''); setMsg('');
    try { const r = await api.put('/auth/settings', body); setUser(r.data.user); setMsg(ok); setToken(''); } catch (e) { setErr(errMsg(e)); }
  };
  return (
    <div className="mx-auto max-w-xl space-y-4 fade">
      <h1 className="text-xl font-semibold">Settings</h1>
      <ErrorBox>{err}</ErrorBox>
      {msg && <div className="rounded-md border border-green-500/40 bg-green-500/10 p-3 text-sm text-green-400">{msg}</div>}
      <div className="card space-y-3 p-5">
        <h2 className="font-medium">Profile</h2>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="text-sm text-muted">{user.email}</div>
        <button className="btn-primary" onClick={() => save({ name }, 'Profile updated')}>Save</button>
      </div>
      <div className="card space-y-3 p-5">
        <h2 className="font-medium">GitHub access token</h2>
        <p className="text-sm text-muted">Needed for private repositories and higher rate limits. Stored encrypted (AES-256-GCM) and never sent back to the browser. Status: <b>{user.hasGithubToken ? 'token saved' : 'not set'}</b></p>
        <input className="input" type="password" placeholder="ghp_… or github_pat_…" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" />
        <div className="flex gap-2">
          <button className="btn-primary" disabled={!token} onClick={() => save({ githubToken: token }, 'Token saved')}>Save token</button>
          {user.hasGithubToken && <button className="btn-ghost" onClick={() => save({ githubToken: '' }, 'Token removed')}>Remove</button>}
        </div>
      </div>
    </div>
  );
}
