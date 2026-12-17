import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { MessageSquare, FolderTree, Network, BarChart3, Bug, FileText, RefreshCw, Trash2 } from 'lucide-react';
import api, { errMsg } from '../api.js';
import { Spinner, ErrorBox, StatusBadge } from '../components/ui.jsx';
import ChatTab from '../components/ChatTab.jsx';
import FilesTab from '../components/FilesTab.jsx';
import ArchTab from '../components/ArchTab.jsx';
import { InsightsTab, DebugTab, DocsTab } from '../components/AnalysisTabs.jsx';

const TABS = [['chat', 'Chat', MessageSquare], ['files', 'Files & Explain', FolderTree], ['arch', 'Architecture', Network], ['insights', 'Insights & Impact', BarChart3], ['debug', 'Debug', Bug], ['docs', 'Docs', FileText]];

export default function RepoPage() {
  const { id } = useParams(); const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [data, setData] = useState(null); const [err, setErr] = useState('');
  const tab = sp.get('tab') || 'chat';
  const load = useCallback(() => api.get(`/repos/${id}`).then((r) => setData(r.data)).catch((e) => setErr(errMsg(e))), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!data || !['pending', 'indexing'].includes(data.repo.status)) return;
    const t = setInterval(load, 2000); return () => clearInterval(t);
  }, [data, load]);
  const go = (t, extra = {}) => setSp({ tab: t, ...extra });

  if (err) return <ErrorBox>{err}</ErrorBox>;
  if (!data) return <Spinner label="Loading repository…" />;
  const { repo, job } = data;
  const ready = repo.status === 'ready';
  const pct = job?.total ? Math.round((job.processed / job.total) * 100) : 0;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4 fade">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2"><h1 className="truncate text-xl font-semibold">{repo.fullName}</h1><StatusBadge status={repo.status} /></div>
          <p className="text-sm text-muted">{repo.description}</p>
          <div className="mt-1 flex flex-wrap gap-2">{Object.entries(repo.stats?.languages || {}).map(([l, n]) => <span key={l} className="chip">{l} · {n}</span>)}<span className="chip">{repo.stats?.files || 0} files</span><span className="chip">{repo.stats?.chunks || 0} chunks</span></div>
        </div>
        <div className="flex gap-2">
          {repo.source === 'github' && <button className="btn-ghost" onClick={() => api.post(`/repos/${id}/reindex`).then(load)}><RefreshCw className="h-4 w-4" />Re-index</button>}
          <button className="btn-ghost text-red-400" onClick={() => confirm('Delete this repository and all its data?') && api.delete(`/repos/${id}`).then(() => nav('/dashboard'))}><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>

      {!ready && (
        <div className="card p-4">
          {repo.status === 'failed' ? <ErrorBox>{job?.error || 'Indexing failed'}</ErrorBox> : (<>
            <div className="mb-2 flex justify-between text-sm"><span>{job?.message || 'Queued…'}</span><span className="text-muted">{job?.status} · {pct}%</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} /></div>
          </>)}
        </div>
      )}

      <div className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([k, label, Icon]) => (
          <button key={k} onClick={() => go(k)} className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm ${tab === k ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg'}`}><Icon className="h-4 w-4" />{label}</button>
        ))}
      </div>

      {ready ? (
        <div key={tab}>
          {tab === 'chat' && <ChatTab repoId={id} initialConv={sp.get('c')} />}
          {tab === 'files' && <FilesTab repoId={id} initialFile={sp.get('file')} />}
          {tab === 'arch' && <ArchTab repoId={id} openFile={(p) => go('files', { file: p })} />}
          {tab === 'insights' && <InsightsTab repoId={id} />}
          {tab === 'debug' && <DebugTab repoId={id} />}
          {tab === 'docs' && <DocsTab repoId={id} repoName={repo.name} />}
        </div>
      ) : repo.status !== 'failed' && <p className="text-sm text-muted">Features unlock when indexing completes.</p>}
    </div>
  );
}
