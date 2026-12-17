import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { auth } from '../middleware/index.js';
import * as Auth from '../controllers/auth.js';
import * as Repo from '../controllers/repo.js';
import * as Chat from '../controllers/chat.js';
import * as An from '../controllers/analysis.js';

const r = Router();
const authLimit = rateLimit({ windowMs: 15 * 60_000, limit: 30, message: { error: 'Too many attempts, try again later' } });
const aiLimit = rateLimit({ windowMs: 60_000, limit: 20, keyGenerator: (req) => req.user?.id || req.ip, message: { error: 'Too many AI requests, slow down' } });

r.post('/auth/register', authLimit, Auth.register);
r.post('/auth/login', authLimit, Auth.login);
r.get('/auth/me', auth, Auth.me);
r.put('/auth/settings', auth, Auth.updateSettings);

r.use(auth);
r.get('/dashboard', Repo.dashboard);
r.get('/repos', Repo.list);
r.post('/repos/github', Repo.connectGithub);
r.post('/repos/zip', Repo.upload, Repo.connectZip);
r.get('/repos/:id', Repo.get);
r.delete('/repos/:id', Repo.remove);
r.post('/repos/:id/reindex', Repo.reindex);
r.get('/repos/:id/files', Repo.files);
r.get('/repos/:id/file', Repo.file);
r.get('/repos/:id/graph', An.graph);
r.get('/repos/:id/insights', An.stats);
r.post('/repos/:id/impact', An.impact);
r.post('/repos/:id/explain', aiLimit, An.explain);
r.post('/repos/:id/bug', aiLimit, An.bug);
r.post('/repos/:id/docs', aiLimit, An.docs);
r.get('/repos/:id/conversations', Chat.listConversations);
r.post('/repos/:id/chat', aiLimit, Chat.chat);
r.get('/conversations/:cid', Chat.getConversation);
r.delete('/conversations/:cid', Chat.deleteConversation);
export default r;
