import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Github, Upload, Loader2 } from 'lucide-react';
import api, { errMsg } from '../api.js';
import { ErrorBox } from '../components/ui.jsx';

export default function Connect() {
  const nav = useNavigate();
  const [mode, setMode] = useState('github');
  const [url, setUrl] = useState(''); const [file, setFile] = useState(null); const [name, setName] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      let r;
      if (mode === 'github') r = await api.post('/repos/github', { url });
      else { const fd = new FormData(); fd.append('file', file); if (name) fd.append('name', name); r = await api.post('/repos/zip', fd); }
      nav(`/repos/${r.data.repo._id}`);
    } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  const tab = (m) => `btn ${mode === m ? 'bg-accent/15 text-fg' : 'text-muted'}`;
  return (
    <div className="mx-auto max-w-xl space-y-4 fade">
      <h1 className="text-xl font-semibold">Connect a repository</h1>
      <div className="card space-y-4 p-5">
        <div className="flex gap-2"><button className={tab('github')} onClick={() => setMode('github')}><Github className="h-4 w-4" />GitHub URL</button><button className={tab('zip')} onClick={() => setMode('zip')}><Upload className="h-4 w-4" />ZIP upload</button></div>
        <form onSubmit={submit} className="space-y-4">
          <ErrorBox>{err}</ErrorBox>
          {mode === 'github' ? (<>
            <input className="input" placeholder="https://github.com/owner/repository" value={url} onChange={(e) => setUrl(e.target.value)} required />
            <p className="text-xs text-muted">Public repos work out of the box. For private repos, add a GitHub token with <code>repo</code> read access in <Link to="/settings" className="text-accent">Settings</Link>.</p>
          </>) : (<>
            <input className="input" placeholder="Project name (optional)" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            <input className="input" type="file" accept=".zip" onChange={(e) => setFile(e.target.files[0])} required />
            <p className="text-xs text-muted">Max 50 MB. Files are only read as text — nothing is ever executed.</p>
          </>)}
          <button className="btn-primary w-full" disabled={busy || (mode === 'zip' && !file)}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Connect &amp; index</button>
        </form>
        <p className="text-xs text-muted">Excluded automatically: node_modules, dist, build, .git, binaries, lockfiles, .env files, keys and other secrets.</p>
      </div>
    </div>
  );
}
