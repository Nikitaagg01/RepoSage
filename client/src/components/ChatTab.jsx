import { useEffect, useRef, useState } from 'react';
import { Send, Loader2, Plus, Trash2, User, Sparkles } from 'lucide-react';
import api, { errMsg } from '../api.js';
import { Md, SourceList, ErrorBox, CopyButton } from './ui.jsx';

const SUGGESTIONS = ['Give me an overview of this project and its folder structure', 'Explain the complete authentication flow', 'Which API handles user registration?', 'Explain the relationship between controllers, models, and routes', 'Explain the frontend-to-backend request flow'];

export default function ChatTab({ repoId, initialConv }) {
  const [convs, setConvs] = useState([]); const [cid, setCid] = useState(null);
  const [msgs, setMsgs] = useState([]); const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const end = useRef();
  const loadList = () => api.get(`/repos/${repoId}/conversations`).then((r) => setConvs(r.data)).catch(() => {});
  const open = (id) => api.get(`/conversations/${id}`).then((r) => { setCid(id); setMsgs(r.data.messages); }).catch((e) => setErr(errMsg(e)));
  useEffect(() => { loadList(); if (initialConv) open(initialConv); }, []); // eslint-disable-line
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const send = async (text) => {
    const q = (text ?? input).trim(); if (!q || busy) return;
    setInput(''); setErr(''); setBusy(true); setMsgs((m) => [...m, { role: 'user', content: q }]);
    try {
      const r = await api.post(`/repos/${repoId}/chat`, { message: q, conversationId: cid || undefined });
      setCid(r.data.conversationId); setMsgs((m) => [...m, r.data.message]); loadList();
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const last = msgs[msgs.length - 1];

  return (
    <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
      <aside className="card h-fit p-2">
        <button className="btn-ghost mb-2 w-full" onClick={() => { setCid(null); setMsgs([]); }}><Plus className="h-4 w-4" />New chat</button>
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {convs.map((c) => (
            <div key={c._id} className={`group flex items-center gap-1 rounded-md px-2 py-1.5 text-sm ${cid === c._id ? 'bg-accent/15' : 'hover:bg-line/40'}`}>
              <button className="min-w-0 flex-1 truncate text-left" onClick={() => open(c._id)}>{c.title}</button>
              <button className="hidden text-muted hover:text-red-400 group-hover:block" onClick={() => api.delete(`/conversations/${c._id}`).then(() => { if (cid === c._id) { setCid(null); setMsgs([]); } loadList(); })}><Trash2 className="h-3.5 w-3.5" /></button>
            </div>))}
          {!convs.length && <div className="p-2 text-xs text-muted">No conversations yet</div>}
        </div>
      </aside>

      <section className="card flex min-h-[60vh] flex-col">
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {!msgs.length && (
            <div className="py-8 text-center">
              <Sparkles className="mx-auto mb-2 h-6 w-6 text-accent" /><div className="font-medium">Ask anything about this repository</div>
              <div className="mx-auto mt-4 flex max-w-xl flex-wrap justify-center gap-2">{SUGGESTIONS.map((s) => <button key={s} className="chip hover:border-accent hover:text-fg" onClick={() => send(s)}>{s}</button>)}</div>
            </div>)}
          {msgs.map((m, i) => (
            <div key={i} className="fade flex gap-3">
              <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${m.role === 'user' ? 'bg-line' : 'bg-accent text-white'}`}>{m.role === 'user' ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}</div>
              <div className="min-w-0 flex-1">
                {m.role === 'user' ? <div className="text-sm">{m.content}</div> : (<>
                  <Md>{m.content}</Md>
                  <div className="mt-1"><CopyButton text={m.content} /></div>
                  <SourceList sources={m.sources} />
                </>)}
              </div>
            </div>))}
          {busy && <div className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" />Searching the codebase and thinking…</div>}
          <div ref={end} />
        </div>
        {last?.role === 'assistant' && last.followUps?.length > 0 && !busy && (
          <div className="flex flex-wrap gap-2 border-t border-line px-4 py-2">{last.followUps.map((f) => <button key={f} className="chip hover:border-accent hover:text-fg" onClick={() => send(f)}>{f}</button>)}</div>)}
        <div className="space-y-2 border-t border-line p-3">
          <ErrorBox>{err}</ErrorBox>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input className="input" placeholder="Ask about this repository…" value={input} onChange={(e) => setInput(e.target.value)} maxLength={4000} />
            <button className="btn-primary" disabled={busy || !input.trim()}><Send className="h-4 w-4" /></button>
          </form>
        </div>
      </section>
    </div>
  );
}
