import { z } from 'zod';
import { ApiError, wrap } from '../utils/errors.js';
import { getOwned } from './repo.js';
import * as A from '../services/analysis.js';

const ready = async (req) => { const r = await getOwned(req); if (r.status !== 'ready') throw new ApiError(409, 'Repository is not indexed yet'); return r; };

export const graph = wrap(async (req, res) => { const r = await ready(req); const { nodes, links } = await A.buildGraph(r._id); res.json({ nodes, links }); });
export const stats = wrap(async (req, res) => { const r = await ready(req); res.json(await A.insights(r._id)); });
export const impact = wrap(async (req, res) => {
  const r = await ready(req);
  const { path } = z.object({ path: z.string().min(1).max(300) }).parse(req.body);
  const out = await A.impactAnalysis(r._id, path);
  if (!out) throw new ApiError(404, `No file matching "${path}" in this repository`);
  res.json(out);
});
export const bug = wrap(async (req, res) => {
  const r = await ready(req);
  const { error } = z.object({ error: z.string().min(5).max(8000) }).parse(req.body);
  res.json(await A.investigateBug(r, error));
});
export const explain = wrap(async (req, res) => {
  const r = await ready(req);
  const b = z.object({ path: z.string().min(1), startLine: z.number().int().positive().optional(), endLine: z.number().int().positive().optional() }).parse(req.body);
  const out = await A.explainCode(r, b);
  if (!out) throw new ApiError(404, 'File not found');
  res.json(out);
});
export const docs = wrap(async (req, res) => {
  const r = await ready(req);
  const { type } = z.object({ type: z.enum(['overview', 'readme', 'api', 'modules']) }).parse(req.body);
  res.json({ type, markdown: await A.generateDocs(r, type) });
});
