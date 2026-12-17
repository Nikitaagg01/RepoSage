import { z } from 'zod';
import { Conversation } from '../models/index.js';
import { ApiError, wrap } from '../utils/errors.js';
import { getOwned } from './repo.js';
import { answerQuestion } from '../services/rag.js';

export const listConversations = wrap(async (req, res) => {
  const repo = await getOwned(req);
  res.json(await Conversation.find({ user: req.user.id, repo: repo._id }).sort('-updatedAt').select('title updatedAt').limit(30).lean());
});

export const getConversation = wrap(async (req, res) => {
  const c = await Conversation.findOne({ _id: req.params.cid, user: req.user.id }).lean();
  if (!c) throw new ApiError(404, 'Conversation not found');
  res.json(c);
});

export const deleteConversation = wrap(async (req, res) => {
  await Conversation.deleteOne({ _id: req.params.cid, user: req.user.id });
  res.json({ ok: true });
});

export const chat = wrap(async (req, res) => {
  const repo = await getOwned(req);
  if (repo.status !== 'ready') throw new ApiError(409, 'Repository is not indexed yet');
  const { message, conversationId } = z.object({ message: z.string().min(1).max(4000), conversationId: z.string().optional() }).parse(req.body);
  let conv = conversationId ? await Conversation.findOne({ _id: conversationId, user: req.user.id, repo: repo._id }) : null;
  if (!conv) conv = new Conversation({ user: req.user.id, repo: repo._id, title: message.slice(0, 60), messages: [] });
  const history = conv.messages.map((m) => ({ role: m.role, content: m.content }));
  const { answer, sources, followUps } = await answerQuestion({ repo, question: message, history });
  conv.messages.push({ role: 'user', content: message }, { role: 'assistant', content: answer, sources, followUps });
  await conv.save();
  res.json({ conversationId: conv._id, message: conv.messages[conv.messages.length - 1] });
});
