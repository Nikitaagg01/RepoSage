import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderGit2, Files, Code2, Loader2, MessageSquare, PlusCircle } from 'lucide-react';
import api, { errMsg } from '../api.js';
import { Spinner, ErrorBox, Empty, StatusBadge } from '../components/ui.jsx';

const Stat = ({ icon: Icon, label, value }) => <div className="card flex items-center gap-3 p-4"><Icon className="h-5 w-5 text-accent" /><div><div className="text-2xl font-semibold">{value}</div><div className="text-xs text-muted">{label}</div></div></div>;

export default function Dashboard() {
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api.get('/dashboard').then((r) => setD(r.data)).catch((e) => setErr(errMsg(e))); }, []);
  if (err) return <ErrorBox>{err}</ErrorBox>;
  if (!d) return <Spinner label="Loading dashboard…" />;
  const langs = Object.entries(d.languages).sort((a, b) => b[1] - a[1]);
  return (
    <div className="mx-auto max-w-6xl space-y-6 fade">
      <div className="flex items-center justify-between"><h1 className="text-xl font-semibold">Dashboard</h1><Link to="/connect" className="btn-primary"><PlusCircle className="h-4 w-4" />Connect repository</Link></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={FolderGit2} label="Connected repositories" value={d.totalRepos} />
        <Stat icon={Files} label="Indexed files" value={d.totalFiles} />
        <Stat icon={Code2} label="Languages" value={langs.length} />
        <Stat icon={Loader2} label="Currently indexing" value={d.indexing} />
      </div>
      {langs.length > 0 && <div className="flex flex-wrap gap-2">{langs.map(([l, n]) => <span key={l} className="chip">{l} · {n}</span>)}</div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-2 font-medium">Recent repositories</h2>
          {d.recentRepos.length === 0 ? <div className="card"><Empty title="No repositories yet" hint="Connect a GitHub repo or upload a ZIP to get started."><Link to="/connect" className="btn-primary mt-2">Connect repository</Link></Empty></div> :
            <div className="grid gap-3 sm:grid-cols-2">{d.recentRepos.map((r) => (
              <Link key={r._id} to={`/repos/${r._id}`} className="card p-4 transition hover:border-accent">
                <div className="flex items-center justify-between gap-2"><span className="truncate font-medium">{r.fullName}</span><StatusBadge status={r.status} /></div>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{r.description || 'No description'}</p>
                <div className="mt-3 text-xs text-muted">{r.stats?.files || 0} files · {r.stats?.chunks || 0} chunks · {r.source}</div>
              </Link>))}</div>}
        </section>
        <section>
          <h2 className="mb-2 font-medium">Recent conversations</h2>
          <div className="card divide-y divide-line">
            {d.conversations.length === 0 ? <Empty title="No conversations" hint="Ask a question inside any repository." /> : d.conversations.map((c) => (
              <Link key={c._id} to={`/repos/${c.repo?._id}?tab=chat&c=${c._id}`} className="flex items-start gap-2 p-3 text-sm hover:bg-line/30">
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-muted" /><div className="min-w-0"><div className="truncate">{c.title}</div><div className="truncate text-xs text-muted">{c.repo?.fullName}</div></div>
              </Link>))}
          </div>
        </section>
      </div>
    </div>
  );
}
