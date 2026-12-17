import path from 'path';
const EXT = {
  '.js': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript', '.jsx': 'jsx', '.ts': 'typescript', '.tsx': 'tsx',
  '.json': 'json', '.html': 'html', '.css': 'css', '.scss': 'css', '.py': 'python', '.md': 'markdown',
  '.yml': 'yaml', '.yaml': 'yaml', '.toml': 'toml', '.sql': 'sql', '.prisma': 'prisma',
};
const IGNORE_DIRS = new Set(['node_modules', 'dist', 'build', '.git', 'coverage', '.next', 'out', 'venv', '.venv', '__pycache__', 'vendor', '.idea', '.vscode', '.cache']);
const LOCKS = new Set(['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'composer.lock', 'poetry.lock']);
export const MAX_FILE_SIZE = 200 * 1024;
export const JS_LANGS = ['javascript', 'typescript', 'jsx', 'tsx'];

export const languageOf = (p) => {
  const base = path.posix.basename(p).toLowerCase();
  if (base === 'dockerfile') return 'dockerfile';
  return EXT[path.posix.extname(base)] || null;
};
export const safePath = (p) => {
  const n = path.posix.normalize(p.replace(/\\/g, '/')).replace(/^\/+/, '');
  return n.startsWith('..') || n.includes('\0') ? null : n;
};
// Excludes dependencies, build output, binaries, lockfiles and anything that looks like a secret.
export const shouldIndex = (p, size = 0) => {
  const parts = p.split('/');
  if (parts.slice(0, -1).some((d) => IGNORE_DIRS.has(d))) return false;
  const base = parts[parts.length - 1].toLowerCase();
  if (base.startsWith('.env') || /\.(pem|key|p12|pfx|crt|cer|keystore)$/.test(base) || /^id_(rsa|dsa|ecdsa|ed25519)/.test(base)) return false;
  if (/secret|credential/.test(base) || LOCKS.has(base) || base.endsWith('.min.js') || base.endsWith('.map')) return false;
  if (size > MAX_FILE_SIZE) return false;
  return !!languageOf(p);
};
export const categoryOf = (p) => {
  const s = p.toLowerCase();
  if (/(^|\/)(tests?|__tests__)\/|\.(test|spec)\./.test(s)) return 'test';
  if (/controller/.test(s)) return 'controller';
  if (/model|schema|entity/.test(s)) return 'model';
  if (/route|router/.test(s)) return 'route';
  if (/service/.test(s)) return 'service';
  if (/middleware/.test(s)) return 'middleware';
  if (/util|helper|lib\//.test(s)) return 'utility';
  if (/config|\.json$|\.ya?ml$|\.toml$/.test(s)) return 'config';
  if (/component|page|view|\.(jsx|tsx|css|html)$/.test(s)) return 'frontend';
  return 'other';
};
