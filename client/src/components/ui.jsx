import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Check, Copy, Loader2, AlertCircle, Inbox } from 'lucide-react';

export const Spinner = ({ label }) => <div className="flex items-center gap-2 text-sm text-muted p-4"><Loader2 className="h-4 w-4 animate-spin" />{label}</div>;
export const ErrorBox = ({ children }) => children ? <div className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400"><AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />{children}</div> : null;
export const Empty = ({ title, hint, children }) => <div className="flex flex-col items-center gap-2 py-12 text-center"><Inbox className="h-8 w-8 text-muted" /><div className="font-medium">{title}</div>{hint && <div className="text-sm text-muted max-w-sm">{hint}</div>}{children}</div>;

export function CopyButton({ text, className = '' }) {
  const [ok, setOk] = useState(false);
  return <button title="Copy" className={`text-muted hover:text-fg ${className}`} onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200); }}>{ok ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}</button>;
}

export function CodeBlock({ code, lang }) {
  return (
    <div className="my-2 overflow-hidden rounded-md border border-line bg-bg">
      <div className="flex items-center justify-between border-b border-line px-3 py-1 text-xs text-muted"><span>{lang || 'code'}</span><CopyButton text={code} /></div>
      <pre className="overflow-x-auto p-3 text-xs font-mono"><code>{code}</code></pre>
    </div>
  );
}

export function Md({ children }) {
  return (
    <div className="md">
      <ReactMarkdown components={{
        pre: ({ children }) => children,
        code: ({ className, children }) => {
          const raw = String(children);
          if (!className && !raw.endsWith('\n')) return <code className="rounded bg-line/60 px-1 py-0.5 font-mono text-[0.85em]">{children}</code>;
          return <CodeBlock code={raw.replace(/\n$/, '')} lang={className?.replace('language-', '')} />;
        },
      }}>{children || ''}</ReactMarkdown>
    </div>
  );
}

export const StatusBadge = ({ status }) => {
  const m = { ready: 'text-green-400 border-green-500/40', indexing: 'text-amber-400 border-amber-500/40', pending: 'text-amber-400 border-amber-500/40', failed: 'text-red-400 border-red-500/40' };
  return <span className={`chip ${m[status] || ''}`}>{['indexing', 'pending'].includes(status) && <Loader2 className="h-3 w-3 animate-spin" />}{status}</span>;
};

export const SourceList = ({ sources = [] }) => !sources.length ? null : (
  <details className="mt-3 text-sm">
    <summary className="cursor-pointer text-muted hover:text-fg">{sources.length} source{sources.length > 1 ? 's' : ''} from the repository</summary>
    <div className="mt-2 space-y-2">
      {sources.map((s, i) => (
        <div key={i} className="rounded-md border border-line">
          <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-1.5 text-xs">
            <span className="font-mono text-accent break-all">[{i + 1}] {s.path}:{s.startLine}-{s.endLine}</span>
            <CopyButton text={s.snippet} />
          </div>
          <pre className="max-h-56 overflow-auto p-3 text-xs font-mono">{s.snippet}</pre>
        </div>
      ))}
    </div>
  </details>
);
