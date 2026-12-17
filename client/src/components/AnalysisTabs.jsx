import { useEffect, useState } from 'react';
import { Loader2, Download, Check } from 'lucide-react';
import api, { errMsg } from '../api.js';
import { Spinner, ErrorBox, Md, SourceList } from './ui.jsx';

const Bar = ({ label, value, max }) => <div className="flex items-center gap-2 text-xs"><span className="w-28 truncate text-muted">{label}</span><div className="h-2 flex-1 rounded bg-line"><div className="h-2 rounded bg-accent" style={{ width: `${(value / max) * 100}%` }} /></div><span>{value}</span></div>;
const Files = ({ title, items, hint, tone }) => <div><div className={`mb-1 text-sm font-medium ${tone}`}>{title} ({items.length})</div>{hint && <div className="mb-1 text-xs text-muted">{hint}</div>}{items.length ? <ul className="space-y-0.5 font-mono text-xs">{items.map((i) => <li key={i} className="break-all">{i}</li>)}</ul> : <div className="text-xs text-muted">None found</div>}</div>;

export function InsightsTab({ repoId }) {
  const [s, setS] = useState(null); const [err, setErr] = useState('');
  const [path, setPath] = useState(''); const [imp, setImp] = useState(null); const [busy, setBusy] = useState(false); const [ierr, setIerr] = useState('');
  useEffect(() => { api.get(`/repos/${repoId}/insights`).then((r) => setS(r.data)).catch((e) => setErr(errMsg(e))); }, [repoId]);
  const run = async (e, p = path) => {
    e?.preventDefault(); if (!p.trim()) return; setBusy(true); setIerr(''); setImp(null);
    try { setImp((await api.post(`/repos/${repoId}/impact`, { path: p })).data); } catch (x) { setIerr(errMsg(x)); } finally { setBusy(false); }
  };
  if (err) return <ErrorBox>{err}</ErrorBox>;
  if (!s) return <Spinner label="Analysing repository…" />;
  const mx = (o) => Math.max(1, ...Object.values(o));
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card space-y-2 p-4"><div className="font-medium">Overview</div><div className="text-sm text-muted">{s.totalFiles} files · {s.totalLines.toLocaleString()} lines</div>{Object.entries(s.languages).map(([k, v]) => <Bar key={k} label={k} value={v} max={mx(s.languages)} />)}</div>
        <div className="card space-y-2 p-4"><div className="font-medium">Modules by role</div>{Object.entries(s.categories).map(([k, v]) => <Bar key={k} label={k} value={v} max={mx(s.categories)} />)}</div>
        <div className="card space-y-2 p-4"><div className="font-medium">Most depended-on files</div>{s.mostDepended.length ? s.mostDepended.map((m) => <button key={m.path} onClick={() => { setPath(m.path); run(null, m.path); }} className="flex w-full justify-between gap-2 text-left text-xs hover:text-accent"><span className="truncate font-mono">{m.path}</span><span>{m.dependents}</span></button>) : <div className="text-xs text-muted">No internal imports detected</div>}</div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-4"><div className="mb-2 font-medium">Likely entry points</div><ul className="space-y-0.5 font-mono text-xs">{s.entryPoints.map((p) => <li key={p}>{p}</li>)}</ul></div>
        <div className="card p-4"><div className="mb-2 font-medium">External packages</div><div className="flex flex-wrap gap-1.5">{s.externalPackages.map((p) => <span key={p} className="chip">{p}</span>)}</div></div>
      </div>

      <div className="card space-y-3 p-4">
        <div className="font-medium">Impact analysis</div>
        <p className="text-sm text-muted">“If I modify this file, what else could be affected?”</p>
        <form onSubmit={run} className="flex gap-2"><input className="input" placeholder="e.g. userModel.js or src/models/User.js" value={path} onChange={(e) => setPath(e.target.value)} /><button className="btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Analyze</button></form>
        <ErrorBox>{ierr}</ErrorBox>
        {imp && <div className="fade space-y-4">
          <div className="font-mono text-sm text-accent">{imp.target}</div>
          {imp.summary && <Md>{imp.summary}</Md>}
          <div className="grid gap-4 md:grid-cols-2">
            <Files title="Confirmed: directly import it" tone="text-red-400" items={imp.confirmedDirect} hint="Found in import / require statements." />
            <Files title="Possible: indirect (transitive)" tone="text-amber-400" items={imp.possibleIndirect.map((i) => `${i.path}  (depth ${i.depth})`)} hint="Depend on it through other files." />
            <Files title="Possible: mention its name" tone="text-amber-400" items={imp.possibleByReference} hint="Text match only — no import found (e.g. dynamic loading, strings)." />
            <Files title="It depends on" tone="text-muted" items={imp.dependsOn} />
          </div>
        </div>}
      </div>
    </div>
  );
}

export function DebugTab({ repoId }) {
  const [text, setText] = useState(''); const [r, setR] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const run = async () => { setBusy(true); setErr(''); setR(null); try { setR((await api.post(`/repos/${repoId}/bug`, { error: text })).data); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); } };
  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <div className="font-medium">Bug investigation</div>
        <p className="text-sm text-muted">Paste an error message or stack trace. RepoSage finds related code and suggests causes and fixes. It never modifies or runs your code.</p>
        <textarea className="input h-40 font-mono text-xs" placeholder="TypeError: Cannot read properties of undefined (reading 'id')&#10;    at login (src/controllers/auth.js:42:18)" value={text} onChange={(e) => setText(e.target.value)} maxLength={8000} />
        <button className="btn-primary" disabled={busy || text.trim().length < 5} onClick={run}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Investigate</button>
        <ErrorBox>{err}</ErrorBox>
      </div>
      {r && <div className="card fade p-4">
        {r.matchedFiles.length > 0 && <div className="mb-2 flex flex-wrap gap-2">{r.matchedFiles.map((f, i) => <span key={i} className="chip font-mono">{f.path}:{f.line}</span>)}</div>}
        <Md>{r.answer}</Md><SourceList sources={r.sources} />
      </div>}
    </div>
  );
}

const DOC_TYPES = [['overview', 'Project overview'], ['readme', 'README.md'], ['api', 'API documentation'], ['modules', 'Module & function docs']];
export function DocsTab({ repoId, repoName }) {
  const [type, setType] = useState('readme'); const [md, setMd] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [approved, setApproved] = useState(false);
  const gen = async () => { setBusy(true); setErr(''); setMd(''); setApproved(false); try { setMd((await api.post(`/repos/${repoId}/docs`, { type })).data.markdown); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); } };
  const download = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })); a.download = type === 'readme' ? 'README.md' : `${repoName}-${type}.md`; a.click(); };
  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <div className="font-medium">Automatic documentation</div>
        <div className="flex flex-wrap gap-2"><select className="input max-w-xs" value={type} onChange={(e) => setType(e.target.value)}>{DOC_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><button className="btn-primary" disabled={busy} onClick={gen}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Generate</button></div>
        <ErrorBox>{err}</ErrorBox>
      </div>
      {md && <div className="card fade space-y-3 p-4">
        <Md>{md}</Md>
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} />I reviewed this and approve exporting it</label>
          <button className="btn-primary" disabled={!approved} onClick={download}>{approved ? <Download className="h-4 w-4" /> : <Check className="h-4 w-4" />}Download .md</button>
        </div>
      </div>}
    </div>
  );
}
