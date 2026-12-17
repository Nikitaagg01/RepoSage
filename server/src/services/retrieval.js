import mongoose from 'mongoose';
import { CodeChunk } from '../models/index.js';
import { embedTexts } from './embeddings.js';
import { env } from '../config/env.js';

const STOP = new Set('the a an is are was how what where which does do did of in on to for and or with this that it from by be can i my me about explain show tell work works file files code function'.split(' '));
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

async function semantic(repoId, qv, limit) {
  if (env.useAtlas) {
    try {
      return await CodeChunk.aggregate([
        { $vectorSearch: { index: 'chunk_vector_index', path: 'embedding', queryVector: qv, numCandidates: 200, limit, filter: { repo: new mongoose.Types.ObjectId(repoId) } } },
        { $project: { embedding: 0 } },
      ]);
    } catch (e) { console.warn('Atlas vector search failed, using local scoring:', e.message); }
  }
  const all = await CodeChunk.find({ repo: repoId }).select('+embedding').lean();
  return all.map((c) => ({ c, s: dot(c.embedding, qv) })).sort((a, b) => b.s - a.s).slice(0, limit)
    .map(({ c }) => { delete c.embedding; return c; });
}

async function keyword(repoId, query, limit) {
  const tokens = [...new Set(query.toLowerCase().match(/[a-z_][\w.-]{2,}/g) || [])].filter((t) => !STOP.has(t));
  if (!tokens.length) return [];
  const byText = await CodeChunk.find({ repo: repoId, $text: { $search: tokens.join(' ') } }, { score: { $meta: 'textScore' } })
    .sort({ score: { $meta: 'textScore' } }).limit(limit).select('-embedding').lean();
  // exact file-name mentions (e.g. "userModel.js")
  const names = query.match(/[\w.-]+\.(?:jsx?|tsx?|py|json|html|css|mjs|cjs)/gi) || [];
  const byName = names.length ? await CodeChunk.find({ repo: repoId, path: { $regex: `(^|/)(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`, $options: 'i' } }).select('-embedding').limit(limit).lean() : [];
  return [...byName, ...byText];
}

// Hybrid retrieval with reciprocal-rank fusion of semantic + keyword results.
export async function retrieve(repoId, query, k = 8) {
  const [qv] = await embedTexts([query]);
  const [sem, kw] = await Promise.all([semantic(repoId, qv, 20), keyword(repoId, query, 20)]);
  const score = new Map(); const byId = new Map();
  [sem, kw].forEach((list) => list.forEach((c, rank) => {
    const id = String(c._id); byId.set(id, c);
    score.set(id, (score.get(id) || 0) + 1 / (60 + rank));
  }));
  return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, k).map(([id]) => byId.get(id));
}
