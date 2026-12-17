import { Octokit } from '@octokit/rest';
import AdmZip from 'adm-zip';
import { ApiError } from '../utils/errors.js';
import { shouldIndex, safePath } from '../utils/files.js';
import { env } from '../config/env.js';

export function parseGithubUrl(url) {
  const m = url.trim().match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/.*)?$/i);
  return m ? { owner: m[1], repo: m[2] } : null;
}

const explain = (e) => {
  if (e.status === 404) return new ApiError(404, 'Repository not found. If it is private, add a GitHub token with repo access in Settings.');
  if (e.status === 401) return new ApiError(401, 'GitHub token is invalid or expired');
  if (e.status === 403) return new ApiError(429, 'GitHub rate limit reached. Add a GitHub token in Settings and retry later.');
  return e;
};

export async function fetchRepoMeta(owner, repo, token) {
  try { return (await new Octokit({ auth: token }).repos.get({ owner, repo })).data; } catch (e) { throw explain(e); }
}

export async function fetchRepoFiles(owner, repo, branch, token, onProgress) {
  const kit = new Octokit({ auth: token });
  let tree;
  try { tree = (await kit.git.getTree({ owner, repo, tree_sha: branch, recursive: 'true' })).data.tree; } catch (e) { throw explain(e); }
  const wanted = tree.filter((t) => t.type === 'blob' && shouldIndex(t.path, t.size || 0)).slice(0, env.maxFiles);
  const files = [];
  let i = 0, done = 0;
  const worker = async () => {
    while (i < wanted.length) {
      const t = wanted[i++];
      try {
        const { data } = await kit.git.getBlob({ owner, repo, file_sha: t.sha });
        const buf = Buffer.from(data.content, 'base64');
        if (!buf.includes(0)) files.push({ path: t.path, content: buf.toString('utf8') });
      } catch (e) { if (e.status === 403) throw explain(e); }
      onProgress?.(++done, wanted.length);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return files;
}

// Files are only read as text. Nothing from a ZIP is ever executed.
export function readZip(buffer) {
  let zip;
  try { zip = new AdmZip(buffer); } catch { throw new ApiError(400, 'Invalid ZIP file'); }
  const entries = zip.getEntries().filter((e) => !e.isDirectory);
  if (entries.length > 50000) throw new ApiError(400, 'ZIP contains too many files');
  const names = entries.map((e) => e.entryName.replace(/\\/g, '/'));
  const top = names[0]?.split('/')[0];
  const strip = names.length > 0 && names.every((n) => n.startsWith(top + '/'));
  const files = [];
  let total = 0;
  entries.forEach((e, idx) => {
    const p = safePath(strip ? names[idx].slice(top.length + 1) : names[idx]);
    const size = e.header.size;
    total += size;
    if (total > 500 * 1024 * 1024) throw new ApiError(400, 'ZIP is too large when extracted');
    if (!p || !shouldIndex(p, size) || files.length >= env.maxFiles) return;
    const buf = e.getData();
    if (!buf.includes(0)) files.push({ path: p, content: buf.toString('utf8') });
  });
  return files;
}
