# RepoSage – AI-Powered Codebase Understanding Platform

Connect a GitHub repo or upload a ZIP, index it with embeddings, then ask questions, explore architecture, analyse impact, debug errors and generate docs – all grounded in your real source code.

## Stack
React + Vite + Tailwind + React Router + Axios + Monaco + react-force-graph · Node/Express + MongoDB/Mongoose · JWT + bcrypt · Multer · Octokit · Groq (chat LLM, OpenAI-compatible API) + local Transformers.js embeddings (`all-MiniLM-L6-v2`, no key needed) · hybrid retrieval (vector + MongoDB text search, rank-fused).

## Quick start
Requirements: Node 18+, a MongoDB (local or Atlas), a free [Groq API key](https://console.groq.com/keys) and internet on first run (to download the ~25 MB embedding model once).

```bash
npm run install:all
cp server/.env.example server/.env     # then edit: MONGODB_URI, JWT_SECRET, GROQ_API_KEY
npm run dev:server                      # terminal 1 → http://localhost:5000
npm run dev:client                      # terminal 2 → http://localhost:5173
```
Open http://localhost:5173, register, click **Connect repository**.

### Vector search modes
* `USE_ATLAS_VECTOR=false` (default): works on any MongoDB; similarity is computed in Node. Good for demos and repos up to a few thousand chunks.
* `USE_ATLAS_VECTOR=true` with an Atlas cluster: the server creates the `chunk_vector_index` Atlas Vector Search index on startup (384 dims, cosine, filter on `repo`) and uses `$vectorSearch`. If the index is still building or fails, it falls back automatically. Manual definition:
```json
{ "fields": [ { "type": "vector", "path": "embedding", "numDimensions": 384, "similarity": "cosine" }, { "type": "filter", "path": "repo" } ] }
```
* If Atlas startup fails with `querySrv ECONNREFUSED`, your configured DNS resolver may not support SRV lookups. Set the optional `MONGODB_DNS_SERVERS` in `server/.env` to a trusted resolver (for example `1.1.1.1`), then restart the server. Multiple resolvers can be comma-separated. Leave it unset to use the system resolver.

## Project structure
```
server/src
  config/env.js            validated environment
  models/index.js          User, Repository, RepositoryFile, CodeChunk, Conversation(+messages), IndexingJob
  middleware/              JWT auth, error handling (zod, multer, mongo)
  controllers/             auth, repo, chat, analysis
  routes/index.js          all routes + rate limiters
  services/
    github.js              URL parsing, Octokit fetch, safe ZIP reader
    indexer.js             background indexing job (fetch → chunk → embed → store, with progress)
    chunker.js             AST chunking (Babel) for JS/TS/JSX/TSX, def/class chunking for Python, windows for others
    deps.js                import/export extraction + path resolution (dependency graph)
    llm.js                 Groq chat completions (retry / rate-limit handling)
    embeddings.js          local embeddings (Transformers.js)
    retrieval.js           hybrid retrieval (semantic + keyword + filename match, RRF)
    rag.js                 grounded prompt + answer/follow-up parsing
    analysis.js            graph, impact analysis, insights, bug investigation, explain, docs
  utils/                   errors, AES-GCM token encryption, file filters
client/src
  pages/                   Landing, Login/Register, Dashboard, Connect, RepoPage, Settings
  components/              ChatTab, FilesTab (Monaco + explain), ArchTab (graph), AnalysisTabs (insights/impact, debug, docs)
```

## API summary (all under `/api`, JWT required except auth)
`POST /auth/register|login` · `GET /auth/me` · `PUT /auth/settings` · `GET /dashboard`
`GET/POST /repos`(`/github`, `/zip`) · `GET/DELETE /repos/:id` · `POST /repos/:id/reindex` · `GET /repos/:id/files|file?path=|graph|insights`
`POST /repos/:id/chat|explain|impact|bug|docs` · `GET /repos/:id/conversations` · `GET/DELETE /conversations/:cid`

## Security notes
bcrypt (cost 12) · JWT 7d · every repo query is scoped to the owner · zod validation · helmet, CORS, rate limits (global, auth, AI) · GitHub token AES-256-GCM encrypted, never returned · ZIP: only .zip, 50 MB cap, path-traversal and zip-bomb checks, files read as text only – **nothing is ever executed** · `.env`, keys, lockfiles, binaries, node_modules etc. are never indexed · repo content is treated as untrusted data in prompts · API keys live only on the server.

## Known limits / honest notes
* GitHub access uses a personal access token (Settings) rather than OAuth app flow.
* Indexing runs as an in-process background job (not a separate queue like BullMQ); restarting the server marks running jobs failed (re-index to retry).
* Caps (`MAX_FILES`, `MAX_CHUNKS`) keep embedding time/cost bounded; large monorepos are truncated.
* Dependency graph is static (import/require analysis); dynamic imports built from variables are not detected, which the impact view labels as “possible”.
* The JWT is stored in localStorage for simplicity; use httpOnly cookies for a hardened production deployment.
* Groq has no embeddings API, so embeddings are generated locally on your CPU. Indexing speed depends on your machine (roughly 20–60 chunks/second). Groq's free tier has per-minute token limits; if you hit them, set `GROQ_MODEL=llama-3.1-8b-instant` in `server/.env`.
* If you switch embedding model/dimensions, delete the repo and re-index it (old vectors would not match).
