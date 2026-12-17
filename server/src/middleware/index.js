import jwt from 'jsonwebtoken';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

export const auth = (req, _res, next) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return next(new ApiError(401, 'Authentication required'));
  try { req.user = { id: jwt.verify(h.slice(7), env.jwt).id }; next(); }
  catch { next(new ApiError(401, 'Invalid or expired token')); }
};
export const notFound = (_req, _res, next) => next(new ApiError(404, 'Route not found'));
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) return res.status(400).json({ error: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
  if (err.code === 11000) return res.status(409).json({ error: 'Already exists' });
  if (err.name === 'MulterError') return res.status(400).json({ error: err.message });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message });
};
