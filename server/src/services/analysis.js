import { RepositoryFile } from '../models/index.js';
import { categoryOf } from '../utils/files.js';
import { retrieve } from './retrieval.js';
import { generate } from './llm.js';
import { SYSTEM, formatContext, toSources, treeSummary } from './rag.js';

export async function buildGraph(repoId) {
  const files = await RepositoryFile.find({ repo: repoId }).select('path language lines imports exports').lean();
  const deps = new Map(files.map((f) => [f.path, new Set()]));
  const rev = new Map(files.map((f) => [f.path, new Set()]));
  const links = [];
  for (const f of files) for (const i of f.imports) {
    if (i.resolved && i.resolved !== f.path && !deps.get(f.path).has(i.resolved)) {
      deps.get(f.path).add(i.resolved); rev.get(i.resolved).add(f.path);
      links.push({ source: f.path, target: i.resolved });
    }
  }
  const nodes = files.map((f) => ({
    id: f.path, name: f.path.split('/').pop(), group: categoryOf(f.path), language: f.language, lines: f.lines,
    imports: [...deps.get(f.path)], importedBy: [...rev.get(f.path)], exports: f.exports,
    external: [...new Set(f.imports.filter((i) => !i.resolved && !i.source.startsWith('.')).map((i) => i.source))].slice(0, 15),
  }));
  return { nodes, links, deps, rev };
}

export async function resolveTarget(repoId, input) {
  const q = input.trim().replace(/^\/+/, '');
  const files = await RepositoryFile.find({ repo: repoId }).select('path').lean();
  return files.find((f) => f.path === q) || files.find((f) => f.path.toLowerCase().endsWith('/' + q.toLowerCase())) || files.find((f) => f.path.toLowerCase().includes(q.toLowerCase()));
}

export async function impactAnalysis(repoId, input) {
  const target = await resolveTarget(repoId, input);
  if (!target) return null;
  const { rev, deps } = await buildGraph(repoId);
  const direct = [...rev.get(target.path)];
  const seen = new Set([target.path, ...direct]);
  const indirect = []; let frontier = direct;
  for (let depth = 2; depth <= 4 && frontier.length; depth++) {
    const next = [];
    for (const f of frontier) for (const p of rev.get(f)) if (!seen.has(p)) { seen.add(p); next.push(p); indirect.push({ path: p, depth }); }
    frontier = next;
  }
  // Textual mentions of the module name without an import edge: only *possible* impact.
  const stem = target.path.split('/').pop().replace(/\.[^.]+$/, '');
  const esc = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const mentions = (await RepositoryFile.find({ repo: repoId, path: { $ne: target.path }, content: { $regex: `\\b${esc}\\b` } }).select('path').limit(30).lean())
    .map((f) => f.path).filter((p) => !seen.has(p));
  const result = { target: target.path, dependsOn: [...deps.get(target.path)], confirmedDirect: direct, possibleIndirect: indirect, possibleByReference: mentions };
  try {
    result.summary = await generate({ system: SYSTEM, prompt: `Summarize in 4-6 sentences, for a developer, what changing "${target.path}" could affect. Facts (from static import analysis, do not add files):\nDirectly import it (confirmed): ${direct.join(', ') || 'none'}\nTransitively depend on it (possible indirect): ${indirect.map((i) => i.path).join(', ') || 'none'}\nMention its name without importing it (possible): ${mentions.join(', ') || 'none'}\nIt depends on: ${result.dependsOn.join(', ') || 'none'}` });
  } catch { /* summary is optional */ }
  return result;
}

export async function insights(repoId) {
  const { nodes } = await buildGraph(repoId);
  const count = (fn) => nodes.reduce((a, n) => { const k = fn(n); a[k] = (a[k] || 0) + 1; return a; }, {});
  return {
    totalFiles: nodes.length, totalLines: nodes.reduce((s, n) => s + (n.lines || 0), 0),
    languages: count((n) => n.language), categories: count((n) => n.group),
    mostDepended: [...nodes].sort((a, b) => b.importedBy.length - a.importedBy.length).slice(0, 8).filter((n) => n.importedBy.length).map((n) => ({ path: n.id, dependents: n.importedBy.length })),
    largest: [...nodes].sort((a, b) => b.lines - a.lines).slice(0, 8).map((n) => ({ path: n.id, lines: n.lines })),
    entryPoints: nodes.filter((n) => !n.importedBy.length && n.imports.length && !['test', 'config'].includes(n.group)).slice(0, 10).map((n) => n.id),
    externalPackages: [...new Set(nodes.flatMap((n) => n.external).map((s) => (s.startsWith('@') ? s.split('/').slice(0, 2).join('/') : s.split('/')[0])))].slice(0, 40),
  };
}

const around = (content, line, r = 15) => { const L = content.split('\n'); const s = Math.max(0, line - 1 - r); return { start: s + 1, text: L.slice(s, line + r).join('\n') }; };

export async function investigateBug(repo, error) {
  const files = await RepositoryFile.find({ repo: repo._id }).select('path content').lean();
  const mentioned = []; const seen = new Set();
  for (const m of error.matchAll(/([\w@./\\-]+\.(?:jsx?|tsx?|py|mjs|cjs))(?::(\d+))?/g)) {
    const p = m[1].replace(/\\/g, '/');
    const f = files.find((x) => p.endsWith(x.path) || x.path.endsWith(p.replace(/^\.?\//, '')));
    if (f && !seen.has(f.path + m[2])) { seen.add(f.path + m[2]); mentioned.push({ f, line: m[2] ? Number(m[2]) : 1 }); }
  }
  const direct = mentioned.slice(0, 4).map(({ f, line }) => { const a = around(f.content, line); return `FILE FROM STACK TRACE ${f.path} (lines ${a.start}+):\n\`\`\`\n${a.text}\n\`\`\``; }).join('\n\n');
  const chunks = await retrieve(repo._id, error.slice(0, 600), 6);
  const prompt = `Repository: ${repo.fullName}\n\nERROR / STACK TRACE:\n${error.slice(0, 6000)}\n\n${direct}\n\nRELATED CODE:\n${formatContext(chunks)}\n\nProvide: 1) Most likely cause(s), 2) Evidence from the code with file paths and lines, 3) Step-by-step debugging steps, 4) A suggested code-level fix as a snippet. Say clearly when evidence is insufficient. You are only suggesting; nothing will be executed or modified.`;
  return { answer: await generate({ system: SYSTEM, prompt }), sources: toSources(chunks), matchedFiles: mentioned.map(({ f, line }) => ({ path: f.path, line })) };
}

export async function explainCode(repo, { path, startLine, endLine }) {
  const f = await RepositoryFile.findOne({ repo: repo._id, path }).lean();
  if (!f) return null;
  const lines = f.content.split('\n');
  const s = startLine ? Math.max(1, startLine) : 1; const e = endLine ? Math.min(lines.length, endLine) : lines.length;
  const code = lines.slice(s - 1, e).join('\n').slice(0, 14000);
  const { deps, rev } = await buildGraph(repo._id);
  const prompt = `Repository: ${repo.fullName}\nFile: ${path}\nSelected lines: ${s}-${e}\n\n\`\`\`${f.language}\n${code}\n\`\`\`\n\nImports resolved inside repo: ${[...(deps.get(path) || [])].join(', ') || 'none'}\nFiles that import this file: ${[...(rev.get(path) || [])].join(', ') || 'none'}\n\nExplain in beginner-friendly Markdown with these sections: **What it does**, **Inputs & outputs**, **Dependencies**, **Role in the project**, **Relationship with other files**, **Edge cases & pitfalls**. Only use facts visible above.`;
  return { path, startLine: s, endLine: e, explanation: await generate({ system: SYSTEM, prompt }) };
}

const DOC_FOCUS = {
  overview: { re: /package\.json|readme|(^|\/)(app|server|index|main)\.(js|ts|py|jsx|tsx)$/i, ask: 'a concise project overview: purpose, tech stack, structure, how the parts interact.' },
  readme: { re: /package\.json|readme|(^|\/)(app|server|index|main)\.(js|ts|py|jsx|tsx)$|config/i, ask: 'a complete, professional README.md (title, description, features, tech stack, project structure, installation, environment variables only if visible, usage, scripts).' },
  api: { re: /route|controller|api|(^|\/)(app|server|main)\.(js|ts|py)$/i, ask: 'API documentation: every endpoint you can confirm (method, path, handler file, auth if visible, request/response shape if visible). Omit anything not visible.' },
  modules: { re: /./, ask: 'module descriptions and key function explanations for the most important files, grouped by folder.' },
};
export async function generateDocs(repo, type) {
  const cfg = DOC_FOCUS[type];
  const { nodes } = await buildGraph(repo._id);
  const rank = new Map(nodes.map((n) => [n.id, n.importedBy.length]));
  let files = await RepositoryFile.find({ repo: repo._id }).select('path content').lean();
  files = files.filter((f) => cfg.re.test(f.path)).sort((a, b) => (rank.get(b.path) || 0) - (rank.get(a.path) || 0)).slice(0, 10);
  let budget = 14000;
  const body = files.map((f) => { const t = f.content.slice(0, Math.min(1800, budget)); budget -= t.length; return budget < 0 ? '' : `### ${f.path}\n\`\`\`\n${t}\n\`\`\``; }).join('\n\n');
  const prompt = `Repository: ${repo.fullName}\n\nFILE TREE (partial):\n${await treeSummary(repo._id, 120)}\n\nKEY FILES:\n${body}\n\nWrite ${cfg.ask} Output Markdown only. Do not invent anything not supported by the files above.`;
  return generate({ system: SYSTEM, prompt, temperature: 0.3 });
}
