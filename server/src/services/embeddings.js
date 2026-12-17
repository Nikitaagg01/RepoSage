import { env } from '../config/env.js';

// Groq has no embeddings endpoint, so embeddings are computed locally with Transformers.js (ONNX, CPU).
// The model (~25 MB) is downloaded once on first use and cached on disk. No API key needed.
let extractor;
const load = () => {
  extractor ||= import('@xenova/transformers').then(({ pipeline }) => pipeline('feature-extraction', env.embedModel))
    .catch((e) => { extractor = null; throw new Error(`Could not load embedding model "${env.embedModel}" (needs internet on first run): ${e.message}`); });
  return extractor;
};
export const warmup = () => load().then(() => console.log('Embedding model ready')).catch((e) => console.warn(e.message));

export async function embedTexts(texts) {
  const ex = await load();
  const out = [];
  for (let i = 0; i < texts.length; i += 16) {
    const res = await ex(texts.slice(i, i + 16).map((t) => t.slice(0, 2000)), { pooling: 'mean', normalize: true });
    out.push(...res.tolist());
  }
  return out;
}
