import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from '../models/index.js';
import { env } from '../config/env.js';
import { ApiError, wrap } from '../utils/errors.js';
import { encrypt } from '../utils/crypto.js';

const sign = (u) => jwt.sign({ id: u._id }, env.jwt, { expiresIn: '7d' });
const pub = (u) => ({ id: u._id, name: u.name, email: u.email, hasGithubToken: !!u.githubToken });

export const register = wrap(async (req, res) => {
  const b = z.object({ name: z.string().min(2).max(80), email: z.string().email(), password: z.string().min(8).max(128) }).parse(req.body);
  if (await User.exists({ email: b.email.toLowerCase() })) throw new ApiError(409, 'Email already registered');
  const u = await User.create({ name: b.name, email: b.email, password: await bcrypt.hash(b.password, 12) });
  res.status(201).json({ token: sign(u), user: pub(u) });
});

export const login = wrap(async (req, res) => {
  const b = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
  const u = await User.findOne({ email: b.email.toLowerCase() }).select('+password +githubToken');
  if (!u || !(await bcrypt.compare(b.password, u.password))) throw new ApiError(401, 'Invalid email or password');
  res.json({ token: sign(u), user: pub(u) });
});

export const me = wrap(async (req, res) => {
  const u = await User.findById(req.user.id).select('+githubToken');
  if (!u) throw new ApiError(401, 'User no longer exists');
  res.json({ user: pub(u) });
});

export const updateSettings = wrap(async (req, res) => {
  const b = z.object({ name: z.string().min(2).max(80).optional(), githubToken: z.string().max(300).optional() }).parse(req.body);
  const u = await User.findById(req.user.id).select('+githubToken');
  if (b.name) u.name = b.name;
  if (b.githubToken !== undefined) u.githubToken = b.githubToken ? encrypt(b.githubToken.trim()) : undefined;
  await u.save();
  res.json({ user: pub(u) });
});
