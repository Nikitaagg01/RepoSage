import { Link } from 'react-router-dom';
import { Sparkles, MessageSquare, Network, GitBranch, Bug, FileText, ShieldCheck } from 'lucide-react';

const features = [
  [MessageSquare, 'Ask anything', 'Grounded answers with real file paths, snippets and line references.'],
  [Network, 'Architecture map', 'Interactive dependency graph of controllers, models, routes and more.'],
  [GitBranch, 'Impact analysis', 'See what breaks if you change a file — confirmed vs. possible impact.'],
  [Bug, 'Bug investigation', 'Paste a stack trace, get causes, debugging steps and a suggested fix.'],
  [FileText, 'Auto documentation', 'README, API docs and module summaries — exported only after you approve.'],
  [ShieldCheck, 'Safe by design', 'Your code is only read as text, never executed. Secrets are excluded.'],
];
export default function Landing() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-4">
        <div className="flex items-center gap-2 font-semibold"><Sparkles className="h-5 w-5 text-accent" />RepoSage</div>
        <div className="flex gap-2"><Link to="/login" className="btn-ghost">Log in</Link><Link to="/register" className="btn-primary">Get started</Link></div>
      </header>
      <section className="mx-auto max-w-3xl px-4 py-20 text-center fade">
        <span className="chip mb-4">RAG · Embeddings · Vector search</span>
        <h1 className="text-4xl font-bold tracking-tight md:text-6xl">Understand Any Codebase.<br /><span className="text-accent">Ask Anything.</span> Build Smarter.</h1>
        <p className="mx-auto mt-5 max-w-xl text-muted">Connect a GitHub repository or upload a ZIP. RepoSage indexes your code and answers questions using the actual source — never made-up files.</p>
        <div className="mt-8 flex justify-center gap-3"><Link to="/register" className="btn-primary px-5 py-2.5">Start for free</Link><Link to="/login" className="btn-ghost px-5 py-2.5">I have an account</Link></div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-24 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([Icon, t, d]) => <div key={t} className="card p-5"><Icon className="mb-3 h-5 w-5 text-accent" /><div className="font-medium">{t}</div><p className="mt-1 text-sm text-muted">{d}</p></div>)}
      </section>
    </div>
  );
}
