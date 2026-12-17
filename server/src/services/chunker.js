import { parse } from '@babel/parser';
import { JS_LANGS } from '../utils/files.js';

const TARGET = 60;   // merge small adjacent units up to this many lines
const MAX = 120;     // split units larger than this

function jsUnits(content) {
  let ast;
  for (const plugins of [['jsx', 'typescript'], ['typescript'], ['jsx']]) {
    try { ast = parse(content, { sourceType: 'unambiguous', plugins, errorRecovery: true }); break; } catch { /* try next */ }
  }
  if (!ast) return [];
  return ast.program.body.map((node) => {
    const d = node.declaration || node;
    let name = d.id?.name;
    if (!name && d.type === 'VariableDeclaration') name = d.declarations.map((x) => x.id?.name).filter(Boolean).join(', ');
    if (!name && node.type === 'ImportDeclaration') name = 'imports';
    if (!name) name = content.slice(node.start, node.start + 60).split('\n')[0];
    const start = node.leadingComments?.[0]?.loc.start.line ?? node.loc.start.line;
    return { name, kind: d.type, startLine: start, endLine: node.loc.end.line };
  });
}

function pyUnits(lines) {
  const starts = [];
  lines.forEach((l, i) => { if (/^(async\s+def|def|class)\s+\w+/.test(l)) starts.push(i); });
  if (!starts.length) return [];
  const units = [];
  const begin = (i) => { while (i > 0 && /^(@|#)/.test(lines[i - 1])) i--; return i; };
  const bounds = starts.map(begin);
  if (bounds[0] > 0) units.push({ name: 'module header', kind: 'module', startLine: 1, endLine: bounds[0] });
  starts.forEach((s, k) => {
    let end = (bounds[k + 1] ?? lines.length) - 1;
    while (end > s && !lines[end].trim()) end--;
    units.push({ name: lines[s].match(/(?:def|class)\s+(\w+)/)[1], kind: /^class/.test(lines[s]) ? 'class' : 'function', startLine: bounds[k] + 1, endLine: end + 1 });
  });
  return units;
}

function windowUnits(lines, size = 50) {
  const out = [];
  for (let i = 0; i < lines.length; i += size) out.push({ name: `lines ${i + 1}-${Math.min(i + size, lines.length)}`, kind: 'block', startLine: i + 1, endLine: Math.min(i + size, lines.length) });
  return out;
}

export function chunkFile(content, language) {
  const lines = content.split('\n');
  let units = [];
  try {
    if (JS_LANGS.includes(language)) units = jsUnits(content);
    else if (language === 'python') units = pyUnits(lines);
  } catch { units = []; }
  if (!units.length) units = windowUnits(lines);

  // split oversized units
  const sized = units.flatMap((u) => {
    const n = u.endLine - u.startLine + 1;
    if (n <= MAX) return [u];
    const parts = [];
    for (let s = u.startLine, p = 1; s <= u.endLine; s += MAX, p++) parts.push({ ...u, name: `${u.name} (part ${p})`, startLine: s, endLine: Math.min(s + MAX - 1, u.endLine) });
    return parts;
  });

  // merge small neighbours
  const merged = [];
  for (const u of sized) {
    const last = merged[merged.length - 1];
    if (last && u.endLine - last.startLine + 1 <= TARGET && !/part \d+\)$/.test(u.name)) {
      last.endLine = u.endLine;
      if (!last.name.split(', ').includes(u.name) && last.name.length < 80) last.name += `, ${u.name}`;
      last.kind = last.kind === u.kind ? last.kind : 'mixed';
    } else merged.push({ ...u });
  }
  return merged
    .map((u) => ({ ...u, content: lines.slice(u.startLine - 1, u.endLine).join('\n') }))
    .filter((u) => u.content.trim());
}
