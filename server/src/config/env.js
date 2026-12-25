import 'dotenv/config';
const need = (k) => { if (!process.env[k]) throw new Error(`Missing required env var: ${k}`); return process.env[k]; };
export const env = {
  port: process.env.PORT || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongo: need('MONGODB_URI'),
  mongoDnsServers: (process.env.MONGODB_DNS_SERVERS || '').split(',').map((server) => server.trim()).filter(Boolean),
  jwt: need('JWT_SECRET'),
  encKey: process.env.ENCRYPTION_KEY || process.env.JWT_SECRET,
  groqKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  groqBase: process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1',
  embedModel: process.env.EMBED_MODEL || 'Xenova/all-MiniLM-L6-v2',
  dims: Number(process.env.EMBED_DIMENSIONS || 384),
  useAtlas: process.env.USE_ATLAS_VECTOR === 'true',
  maxFiles: Number(process.env.MAX_FILES || 800),
  maxChunks: Number(process.env.MAX_CHUNKS || 4000),
};
