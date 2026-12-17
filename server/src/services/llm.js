import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Groq exposes an OpenAI-compatible chat completions API.
export async function generate({ system, history = [], prompt, temperature = 0.2 }) {
  if (!env.groqKey) throw new ApiError(503, 'GROQ_API_KEY is not configured on the server');
  const body = JSON.stringify({
    model: env.groqModel, temperature, max_tokens: 2048,
    messages: [{ role: 'system', content: system }, ...history.map((m) => ({ role: m.role, content: m.content })), { role: 'user', content: prompt }],
  });
  for (let i = 0; i < 4; i++) {
    const res = await fetch(`${env.groqBase}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.groqKey}` }, body });
    if (res.ok) {
      const data = await res.json();
      const text = data.choices?.[0]?.message?.content || '';
      if (!text) throw new ApiError(502, 'The model returned an empty response');
      return text;
    }
    if ((res.status === 429 || res.status >= 500) && i < 3) {
      const wait = Number(res.headers.get('retry-after')) * 1000 || 2000 * 2 ** i;
      await sleep(Math.min(wait, 20000)); continue;
    }
    const t = await res.text();
    if (res.status === 401) throw new ApiError(502, 'Groq rejected the API key (check GROQ_API_KEY)');
    if (res.status === 413 || /too large|tokens per minute/i.test(t)) throw new ApiError(413, 'Request exceeds the Groq model token limit. Try a smaller question, or set GROQ_MODEL=llama-3.1-8b-instant in .env.');
    throw new ApiError(502, `Groq API error ${res.status}: ${t.slice(0, 300)}`);
  }
}
