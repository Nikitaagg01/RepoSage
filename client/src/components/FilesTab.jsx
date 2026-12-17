import { useEffect, useMemo, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { ChevronDown, ChevronRight, File as FileIcon, Wand2, Loader2 } from 'lucide-react';
import api, { errMsg } from '../api.js';
import { Spinner, ErrorBox, Md, Empty } from './ui.jsx';

const monacoLang = (l) => ({ jsx: 'javascript', tsx: 'typescript', dockerfile: 'dockerfile' }[l] || l);

function buildTree(files) {
  const root = { dirs: {}, files: [] };
  for (const f of files) {
    const parts = f.path.split('/'); let n = root;
    parts.slice(0, -1).forEach((d) => { n = n.dirs[d] ||= { dirs: {}, files: [] }; });
    n.files.push({ ...f, name: parts[parts.length - 1] });
  }
  return root;
}
function Node({ node, name, depth, sel, onSel }) {
  const [open, setOpen] = useState(depth < 1);
  const pad = { paddingLeft: depth * 12 + 8 };
  return (
    <div>
      {name && <button className="flex w-full items-center gap-1 py-1 text-left text-sm text-muted hover:text-fg" style={pad} onClick={() => setOpen(!open)}>{open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}{name}</button>}
      {(open || !name) && <>
        {Object.entries(node.dirs).sort().map(([d, n]) => <Node key={d} node={n} name={d} depth={depth + 1} sel={sel} onSel={onSel} />)}
        {node.files.map((f) => <button key={f.path} onClick={() => onSel(f.path)} style={{ paddingLeft: (name ? depth + 1 : depth) * 12 + 8 }} className={`flex w-full items-center gap-1.5 py-1 text-left text-sm ${sel === f.path ? 'bg-accent/15 text-fg' : 'text-muted hover:text-fg'}`}><FileIcon className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{f.name}</span></button>)}
      </>}
    </div>
  );
}

export default function FilesTab({ repoId, initialFile }) {
  const [files, setFiles] = useState(null); const [sel, setSel] = useState(initialFile);
  const [file, setFile] = useState(null); const [range, setRange] = useState(null);
  const [exp, setExp] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const dark = !document.documentElement.classList.contains('light');
  const tree = useMemo(() => buildTree(files || []), [files]);
  useEffect(() => { api.get(`/repos/${repoId}/files`).then((r) => setFiles(r.data)).catch((e) => setErr(errMsg(e))); }, [repoId]);
  useEffect(() => {
    if (!sel) return; setFile(null); setExp(null); setRange(null);
    api.get(`/repos/${repoId}/file`, { params: { path: sel } }).then((r) => setFile(r.data)).catch((e) => setErr(errMsg(e)));
  }, [sel, repoId]);

  const explain = async () => {
    setBusy(true); setErr('');
    try { setExp((await api.post(`/repos/${repoId}/explain`, { path: sel, ...(range || {}) })).data); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const onMount = (ed) => ed.onDidChangeCursorSelection((e) => {
    const s = e.selection; setRange(s.isEmpty() ? null : { startLine: s.startLineNumber, endLine: s.endLineNumber });
  });

  if (!files) return err ? <ErrorBox>{err}</ErrorBox> : <Spinner label="Loading files…" />;
  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <aside className="card max-h-[75vh] overflow-y-auto py-2"><Node node={tree} depth={0} sel={sel} onSel={setSel} /></aside>
      <section className="min-w-0 space-y-3">
        <ErrorBox>{err}</ErrorBox>
        {!sel ? <div className="card"><Empty title="Select a file" hint="Open a file, then explain the whole file or select a block of code to explain just that part." /></div> : !file ? <Spinner label="Loading file…" /> : (<>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="truncate font-mono text-sm">{file.path} <span className="text-muted">· {file.lines} lines</span></div>
            <button className="btn-primary" onClick={explain} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}{range ? `Explain lines ${range.startLine}–${range.endLine}` : 'Explain file'}</button>
          </div>
          <div className="card overflow-hidden"><Editor height="45vh" theme={dark ? 'vs-dark' : 'light'} language={monacoLang(file.language)} value={file.content} onMount={onMount} options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false }} /></div>
          {exp && <div className="card fade p-4"><div className="mb-1 text-xs text-muted">Explanation of {exp.path} (lines {exp.startLine}–{exp.endLine})</div><Md>{exp.explanation}</Md></div>}
        </>)}
      </section>
    </div>
  );
}
