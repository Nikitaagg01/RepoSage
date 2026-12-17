import { Repository, RepositoryFile, CodeChunk, IndexingJob } from '../models/index.js';
import { languageOf } from '../utils/files.js';
import { chunkFile } from './chunker.js';
import { extractImports, extractExports, resolveImport } from './deps.js';
import { embedTexts } from './embeddings.js';
import { env } from '../config/env.js';

export function startIndex(repoId, jobId, getFiles) {
  setImmediate(() => runIndex(repoId, jobId, getFiles).catch((e) => console.error('index crash', e)));
}

export async function runIndex(repoId, jobId, getFiles) {
  const setJob = (patch) => IndexingJob.findByIdAndUpdate(jobId, patch);
  const repo = await Repository.findById(repoId);
  if (!repo) return;
  try {
    await Repository.findByIdAndUpdate(repoId, { status: 'indexing' });
    await setJob({ status: 'fetching', message: 'Fetching repository files…' });
    const raw = await getFiles((done, total) => setJob({ processed: done, total, message: `Fetched ${done}/${total} files` }));
    if (!raw.length) throw new Error('No supported source files were found in this repository');

    await setJob({ status: 'chunking', message: 'Parsing and chunking code…', processed: 0, total: raw.length });
    await Promise.all([RepositoryFile.deleteMany({ repo: repoId }), CodeChunk.deleteMany({ repo: repoId })]);
    const paths = new Set(raw.map((f) => f.path));
    const languages = {};
    const fileDocs = []; let chunks = [];
    for (const f of raw) {
      const language = languageOf(f.path);
      languages[language] = (languages[language] || 0) + 1;
      const imports = extractImports(language, f.content).map((s) => ({ source: s, resolved: resolveImport(f.path, s, paths, language) }));
      fileDocs.push({ repo: repoId, user: repo.user, path: f.path, language, size: Buffer.byteLength(f.content), lines: f.content.split('\n').length, content: f.content, imports, exports: extractExports(language, f.content) });
      if (language !== 'markdown' || chunks.length < env.maxChunks) {
        for (const c of chunkFile(f.content, language)) chunks.push({ repo: repoId, user: repo.user, path: f.path, language, ...c });
      }
    }
    await RepositoryFile.insertMany(fileDocs);
    if (chunks.length > env.maxChunks) chunks = chunks.slice(0, env.maxChunks);

    await setJob({ status: 'embedding', message: 'Generating embeddings…', processed: 0, total: chunks.length });
    for (let i = 0; i < chunks.length; i += 50) {
      const batch = chunks.slice(i, i + 50);
      const vecs = await embedTexts(batch.map((c) => `File: ${c.path}\nSymbol: ${c.name}\n${c.content}`));
      await CodeChunk.insertMany(batch.map((c, k) => ({ ...c, embedding: vecs[k] })));
      await setJob({ processed: Math.min(i + 50, chunks.length), message: `Embedded ${Math.min(i + 50, chunks.length)}/${chunks.length} chunks` });
    }
    await Repository.findByIdAndUpdate(repoId, { status: 'ready', stats: { files: fileDocs.length, chunks: chunks.length, languages } });
    await setJob({ status: 'done', message: 'Indexing complete' });
  } catch (e) {
    console.error('Indexing failed:', e.message);
    await Repository.findByIdAndUpdate(repoId, { status: 'failed' });
    await setJob({ status: 'failed', error: e.message, message: 'Indexing failed' });
  }
}
