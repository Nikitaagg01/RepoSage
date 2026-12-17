import mongoose from 'mongoose';
const { Schema } = mongoose;
const ref = (m) => ({ type: Schema.Types.ObjectId, ref: m, required: true, index: true });

export const User = mongoose.model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  githubToken: { type: String, select: false }, // AES-256-GCM encrypted
}, { timestamps: true }));

export const Repository = mongoose.model('Repository', new Schema({
  user: ref('User'),
  name: String, owner: String, fullName: String, url: String, description: String, defaultBranch: String,
  source: { type: String, enum: ['github', 'zip'] },
  status: { type: String, enum: ['pending', 'indexing', 'ready', 'failed'], default: 'pending' },
  stats: { files: { type: Number, default: 0 }, chunks: { type: Number, default: 0 }, languages: { type: Object, default: {} } },
}, { timestamps: true }));

export const RepositoryFile = mongoose.model('RepositoryFile', new Schema({
  repo: ref('Repository'), user: ref('User'),
  path: { type: String, required: true }, language: String, size: Number, lines: Number,
  content: String,
  imports: [{ _id: false, source: String, resolved: String }],
  exports: [String],
}).index({ repo: 1, path: 1 }, { unique: true }));

export const CodeChunk = mongoose.model('CodeChunk', new Schema({
  repo: ref('Repository'), user: ref('User'),
  path: String, language: String, name: String, kind: String, startLine: Number, endLine: Number,
  content: String,
  embedding: { type: [Number], select: false },
}).index(
  { content: 'text', name: 'text', path: 'text' },
  { name: 'chunk_text', weights: { name: 5, path: 3, content: 1 }, default_language: 'none', language_override: 'textLang' }
));

export const Conversation = mongoose.model('Conversation', new Schema({
  user: ref('User'), repo: ref('Repository'), title: String,
  messages: [{
    role: { type: String, enum: ['user', 'assistant'] }, content: String,
    sources: [{ _id: false, path: String, startLine: Number, endLine: Number, name: String, snippet: String }],
    followUps: [String], createdAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true }));

export const IndexingJob = mongoose.model('IndexingJob', new Schema({
  repo: ref('Repository'), user: ref('User'),
  status: { type: String, enum: ['queued', 'fetching', 'chunking', 'embedding', 'done', 'failed'], default: 'queued' },
  total: { type: Number, default: 0 }, processed: { type: Number, default: 0 },
  message: String, error: String,
}, { timestamps: true }));