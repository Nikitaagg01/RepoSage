import multer from 'multer';
import { z } from 'zod';
import { Repository, RepositoryFile, CodeChunk, Conversation, IndexingJob, User } from '../models/index.js';
import { ApiError, wrap } from '../utils/errors.js';
import { decrypt } from '../utils/crypto.js';
import { parseGithubUrl, fetchRepoMeta, fetchRepoFiles, readZip } from '../services/github.js';
import { startIndex } from '../services/indexer.js';

export const upload = multer({
  storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024, files: 1 },
  fileFilter: (_r, f, cb) => (/\.zip$/i.test(f.originalname) ? cb(null, true) : cb(new ApiError(400, 'Only .zip files are allowed'))),
}).single('file');

export const getOwned = async (req) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new ApiError(404, 'Repository not found');
  const repo = await Repository.findOne({ _id: req.params.id, user: req.user.id });
  if (!repo) throw new ApiError(404, 'Repository not found');
  return repo;
};
const githubToken = async (uid) => { const u = await User.findById(uid).select('+githubToken'); return u?.githubToken ? decrypt(u.githubToken) : undefined; };
const kickoff = async (repo, uid, getFiles) => {
  const job = await IndexingJob.create({ repo: repo._id, user: uid });
  startIndex(repo._id, job._id, getFiles);
  return job;
};

export const list = wrap(async (req, res) => res.json(await Repository.find({ user: req.user.id }).sort('-createdAt').lean()));

export const connectGithub = wrap(async (req, res) => {
  const { url } = z.object({ url: z.string().min(5).max(300) }).parse(req.body);
  const p = parseGithubUrl(url);
  if (!p) throw new ApiError(400, 'Invalid GitHub repository URL (expected https://github.com/owner/repo)');
  const token = await githubToken(req.user.id);
  const meta = await fetchRepoMeta(p.owner, p.repo, token);
  if (await Repository.exists({ user: req.user.id, fullName: meta.full_name })) throw new ApiError(409, 'This repository is already connected');
  const repo = await Repository.create({ user: req.user.id, name: meta.name, owner: meta.owner.login, fullName: meta.full_name, url: meta.html_url, description: meta.description || '', defaultBranch: meta.default_branch, source: 'github' });
  const job = await kickoff(repo, req.user.id, (cb) => fetchRepoFiles(meta.owner.login, meta.name, meta.default_branch, token, cb));
  res.status(201).json({ repo, job });
});

export const connectZip = wrap(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'ZIP file is required');
  const name = (z.string().max(80).optional().parse(req.body.name) || req.file.originalname.replace(/\.zip$/i, '')).replace(/[^\w .-]/g, '');
  const files = readZip(req.file.buffer);
  const repo = await Repository.create({ user: req.user.id, name, owner: 'upload', fullName: `upload/${name}`, description: 'Uploaded ZIP archive', source: 'zip' });
  const job = await kickoff(repo, req.user.id, async () => files);
  res.status(201).json({ repo, job });
});

export const reindex = wrap(async (req, res) => {
  const repo = await getOwned(req);
  if (repo.source !== 'github') throw new ApiError(400, 'Re-upload the ZIP to re-index an uploaded repository');
  const token = await githubToken(req.user.id);
  const job = await kickoff(repo, req.user.id, (cb) => fetchRepoFiles(repo.owner, repo.name, repo.defaultBranch, token, cb));
  res.json({ repo, job });
});

export const get = wrap(async (req, res) => {
  const repo = await getOwned(req);
  const job = await IndexingJob.findOne({ repo: repo._id }).sort('-createdAt').lean();
  res.json({ repo, job });
});

export const remove = wrap(async (req, res) => {
  const repo = await getOwned(req);
  await Promise.all([RepositoryFile.deleteMany({ repo: repo._id }), CodeChunk.deleteMany({ repo: repo._id }), Conversation.deleteMany({ repo: repo._id }), IndexingJob.deleteMany({ repo: repo._id })]);
  await repo.deleteOne();
  res.json({ ok: true });
});

export const files = wrap(async (req, res) => {
  const repo = await getOwned(req);
  res.json(await RepositoryFile.find({ repo: repo._id }).select('path language lines size').sort('path').lean());
});

export const file = wrap(async (req, res) => {
  const repo = await getOwned(req);
  const f = await RepositoryFile.findOne({ repo: repo._id, path: String(req.query.path || '') }).lean();
  if (!f) throw new ApiError(404, 'File not found');
  res.json(f);
});

export const dashboard = wrap(async (req, res) => {
  const repos = await Repository.find({ user: req.user.id }).sort('-createdAt').lean();
  const languages = {};
  repos.forEach((r) => Object.entries(r.stats?.languages || {}).forEach(([k, v]) => { languages[k] = (languages[k] || 0) + v; }));
  const conversations = await Conversation.find({ user: req.user.id }).sort('-updatedAt').limit(6).select('title updatedAt repo').populate('repo', 'fullName').lean();
  res.json({
    totalRepos: repos.length, totalFiles: repos.reduce((s, r) => s + (r.stats?.files || 0), 0), languages,
    indexing: repos.filter((r) => ['pending', 'indexing'].includes(r.status)).length, recentRepos: repos.slice(0, 6), conversations,
  });
});
