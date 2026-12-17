import path from 'path';
import { JS_LANGS } from '../utils/files.js';

export function extractImports(language, content) {
  const out = new Set();
  const grab = (res) => res.forEach((re) => { for (const m of content.matchAll(re)) out.add(m[1]); });
  if (JS_LANGS.includes(language)) {
    grab([/import\s+(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/g, /require\(\s*['"]([^'"]+)['"]\s*\)/g,
      /import\(\s*['"]([^'"]+)['"]\s*\)/g, /export\s+[^'";]*?\s+from\s+['"]([^'"]+)['"]/g]);
  } else if (language === 'python') {
    grab([/^\s*from\s+([.\w]+)\s+import/gm, /^\s*import\s+([\w.]+)/gm]);
  } else if (language === 'html') {
    grab([/<script[^>]+src=["']([^"']+)["']/g, /<link[^>]+href=["']([^"']+)["']/g]);
  } else if (language === 'css') {
    grab([/@import\s+(?:url\()?['"]([^'"]+)['"]/g]);
  }
  return [...out];
}

export function extractExports(language, content) {
  const out = new Set();
  if (JS_LANGS.includes(language)) {
    for (const m of content.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+(\w+)/g)) out.add(m[1]);
    for (const m of content.matchAll(/export\s*\{([^}]+)\}/g)) m[1].split(',').forEach((s) => out.add(s.trim().split(/\s+as\s+/).pop()));
    if (/export\s+default/.test(content)) out.add('default');
    if (/module\.exports/.test(content)) out.add('module.exports');
    for (const m of content.matchAll(/exports\.(\w+)\s*=/g)) out.add(m[1]);
  } else if (language === 'python') {
    for (const m of content.matchAll(/^(?:def|class)\s+(\w+)/gm)) out.add(m[1]);
  }
  return [...out].filter(Boolean).slice(0, 50);
}

const JS_TRY = ['', '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.json', '/index.js', '/index.jsx', '/index.ts', '/index.tsx'];
export function resolveImport(from, source, paths, language) {
  const dir = path.posix.dirname(from);
  let bases = [];
  if (language === 'python') {
    if (source.startsWith('.')) {
      const dots = source.match(/^\.+/)[0].length;
      let d = dir; for (let i = 1; i < dots; i++) d = path.posix.dirname(d);
      bases = [path.posix.join(d, source.slice(dots).replace(/\./g, '/'))];
    } else bases = [source.replace(/\./g, '/')];
    for (const b of bases) for (const s of ['.py', '/__init__.py']) { const p = path.posix.normalize(b + s); if (paths.has(p)) return p; }
    return null;
  }
  if (source.startsWith('.')) bases = [path.posix.join(dir, source)];
  else if (source.startsWith('@/') || source.startsWith('~/')) bases = [path.posix.join(dir.split('/')[0] === 'src' || paths.has('src') ? 'src' : '', source.slice(2)), source.slice(2)];
  else return null; // external package
  for (const b of bases) for (const s of JS_TRY) { const p = path.posix.normalize(b + s); if (paths.has(p)) return p; }
  return null;
}
