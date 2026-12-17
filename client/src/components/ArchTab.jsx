import { useEffect, useRef, useState } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import api, { errMsg } from '../api.js';
import { Spinner, ErrorBox, Empty } from './ui.jsx';

const COLORS = { controller: '#f59e0b', model: '#10b981', route: '#3b82f6', service: '#a855f7', middleware: '#ec4899', utility: '#14b8a6', config: '#94a3b8', frontend: '#6366f1', test: '#78716c', other: '#a1a1aa' };

export default function ArchTab({ repoId, openFile }) {
  const [g, setG] = useState(null); const [err, setErr] = useState(''); const [pick, setPick] = useState(null);
  const [hide, setHide] = useState(new Set(['test']));
  const box = useRef(); const [w, setW] = useState(800);
  useEffect(() => { api.get(`/repos/${repoId}/graph`).then((r) => setG(r.data)).catch((e) => setErr(errMsg(e))); }, [repoId]);
  useEffect(() => { const f = () => box.current && setW(box.current.clientWidth); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, [g]);
  if (err) return <ErrorBox>{err}</ErrorBox>;
  if (!g) return <Spinner label="Building dependency graph…" />;
  const nodes = g.nodes.filter((n) => !hide.has(n.group));
  const ids = new Set(nodes.map((n) => n.id));
  const data = { nodes: nodes.map((n) => ({ ...n })), links: g.links.filter((l) => ids.has(l.source) && ids.has(l.target)).map((l) => ({ ...l })) };
  const groups = [...new Set(g.nodes.map((n) => n.group))];
  const toggle = (k) => setHide((h) => { const n = new Set(h); n.has(k) ? n.delete(k) : n.add(k); return n; });
  if (!g.nodes.length) return <div className="card"><Empty title="No files" /></div>;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">{groups.map((k) => <button key={k} onClick={() => toggle(k)} className={`chip ${hide.has(k) ? 'opacity-40' : ''}`}><span className="h-2 w-2 rounded-full" style={{ background: COLORS[k] }} />{k}</button>)}</div>
        <div ref={box} className="card overflow-hidden">
          <ForceGraph2D width={w} height={520} graphData={data} backgroundColor="rgba(0,0,0,0)" nodeId="id" nodeLabel={(n) => n.id}
            nodeColor={(n) => COLORS[n.group]} nodeVal={(n) => 1 + (n.importedBy?.length || 0)} linkDirectionalArrowLength={4} linkDirectionalArrowRelPos={1}
            linkColor={() => 'rgba(150,150,160,0.35)'} onNodeClick={(n) => setPick(g.nodes.find((x) => x.id === n.id))}
            nodeCanvasObjectMode={() => 'after'} nodeCanvasObject={(n, ctx, s) => { if (s < 1.6) return; ctx.font = `${10 / s}px sans-serif`; ctx.fillStyle = '#a1a1aa'; ctx.fillText(n.name, n.x + 5, n.y + 3); }} />
        </div>
        <p className="text-xs text-muted">Arrows point from the importing file to the file it imports. Bigger nodes are depended on by more files. Zoom to see labels; click a node for details.</p>
      </div>
      <aside className="card h-fit space-y-3 p-4 text-sm">
        {!pick ? <div className="text-muted">Click a node to inspect it.</div> : (<>
          <div className="break-all font-mono text-accent">{pick.id}</div>
          <div className="flex gap-2"><span className="chip">{pick.group}</span><span className="chip">{pick.lines} lines</span></div>
          <List title="Imports" items={pick.imports} /><List title="Imported by" items={pick.importedBy} />
          {pick.external.length > 0 && <List title="External packages" items={pick.external} />}
          {pick.exports.length > 0 && <List title="Exports" items={pick.exports} />}
          <button className="btn-ghost w-full" onClick={() => openFile(pick.id)}>Open &amp; explain</button>
        </>)}
      </aside>
    </div>
  );
}
const List = ({ title, items }) => <div><div className="mb-1 text-xs uppercase tracking-wide text-muted">{title} ({items.length})</div>{items.length ? <ul className="max-h-32 space-y-0.5 overflow-y-auto font-mono text-xs">{items.map((i) => <li key={i} className="break-all">{i}</li>)}</ul> : <div className="text-xs text-muted">none</div>}</div>;
