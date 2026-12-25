
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dns from 'node:dns/promises';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middleware/index.js';
import { CodeChunk, Repository, IndexingJob } from './models/index.js';
import { warmup } from './services/embeddings.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());

// Updated CORS configuration
app.use(cors({
  origin: [
    env.clientUrl,
    'http://localhost:5173',
    'https://repo-sage-pearl.vercel.app',
    'https://repo-sage-nikita-aggarwals-projects.vercel.app'
  ].filter(Boolean),
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

app.use(rateLimit({
  windowMs: 15 * 60_000,
  limit: 600
}));

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

if (env.mongoDnsServers.length) dns.setServers(env.mongoDnsServers);
await mongoose.connect(env.mongo);
console.log('MongoDB connected');

// Jobs interrupted by a restart can never finish: mark them failed.
await IndexingJob.updateMany(
  { status: { $in: ['queued', 'fetching', 'chunking', 'embedding'] } },
  { status: 'failed', error: 'Server restarted during indexing' }
);

await Repository.updateMany(
  { status: { $in: ['pending', 'indexing'] } },
  { status: 'failed' }
);

// Replace old text index
try {
  await CodeChunk.collection.dropIndex('content_text_name_text_path_text');
  console.log('Dropped old text index');
} catch {
  /* not present */
}

await CodeChunk.init();

if (env.useAtlas) {
  try {
    await CodeChunk.collection.createSearchIndex({
      name: 'chunk_vector_index',
      type: 'vectorSearch',
      definition: {
        fields: [
          {
            type: 'vector',
            path: 'embedding',
            numDimensions: env.dims,
            similarity: 'cosine'
          },
          {
            type: 'filter',
            path: 'repo'
          }
        ]
      }
    });

    console.log('Atlas vector index created');
  } catch (e) {
    console.log(
      'Atlas vector index:',
      e.message.includes('already') ? 'already exists' : e.message
    );
  }
}

warmup();

app.listen(env.port, () =>
  console.log(`RepoSage API on http://localhost:${env.port}`)
);
