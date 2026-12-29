# AI-Powered Knowledge Base Assistant

Upload PDF, TXT or Markdown files and ask questions about them. Answers come from
Claude, grounded in the text of the chosen document.

## Features

- Registration and login with bcrypt password hashing and JWT-protected APIs
- Upload, search, filter, sort, preview and delete documents
- Question answering with the sections sent to the model shown under each answer
- Conversation history with search, document and date filters, and deletion
- Dashboard: documents, questions, storage, response time, recent activity
- Responsive UI with loading, empty and error states
- Rate limiting, pagination, Markdown rendering, Docker support, tests

**Stack:** React, TypeScript, Tailwind CSS, Vite · Node.js, Express, TypeScript · MongoDB, Mongoose

## How it works

### The whole system

```
┌─────────────────────────── Browser ───────────────────────────┐
│ React + TypeScript + Tailwind                                 │
│ Pages: Login/Signup · Dashboard · Documents · Ask · History   │
│ lib/api.ts adds the token; lib/auth.tsx logs out on expiry    │
└───────────────────────────────┬───────────────────────────────┘
                                │ HTTP: JSON, or multipart for uploads
                                │ Authorization: Bearer <JWT>
                                ▼
┌──────────────────────── Express API ──────────────────────────┐
│ helmet → JSON parser (100 KB limit)                           │
│                                                               │
│ Public      /signup  /login (rate limited)    /health         │
│ Protected   requireAuth checks the JWT                        │
│             /me  /documents  /ask  /history  /dashboard       │
│                                                               │
│ Services    extract · chunk · retrieve · llm                  │
│ Errors      one handler → { error: { code, message } }        │
└───────────────┬───────────────────────────────┬───────────────┘
                │ Mongoose                      │ HTTPS, official SDK
                ▼                               ▼
┌─────────── MongoDB ───────────┐   ┌──────── Claude API ───────┐
│ users         documents       │   │ claude-opus-5-6           │
│ chunks        conversations   │   │ 60 s timeout, 1 retry     │
└───────────────────────────────┘   └───────────────────────────┘
```

### Uploading a document

```
File ─▶ check type and size ─▶ extract text ─▶ split into chunks ─▶ save
        PDF, TXT, MD           unpdf for PDF    1,200 characters    documents
        up to 5 MB             UTF-8 for text   200 overlap         + chunks
```

The original file isn't kept, only its text.

### Asking a question

```
Question ─▶ verify token ─▶ rate limit ─▶ check you own the document
                            10 a minute              │
                                                     ▼
                                               load its chunks
                                                     │
                              ┌──────────────────────┴─────────────┐
                              ▼                                    ▼
                    16,000 characters or less              longer than that
                       send all of them              BM25 picks the best 8
                              └──────────────────────┬─────────────┘
                                                     ▼
                                     system prompt + chunks + question
                                                     │
                                                     ▼
                                                 Claude API
                                                     │
                                                     ▼
                              save to conversations ─▶ show the answer
```

In production, the same Express server also serves the built React app. During
development, Vite runs it separately and forwards `/api` to Express.

## Setup

Requirements: Node.js 22+, and either MongoDB 6+, Docker, or neither (see `dev:memory`).
You also need a Claude API key from <https://platform.claude.com>. It is billed per use, and a
claude.ai subscription does not include it. Without a key, set `LLM_PROVIDER=mock` to try the app
with placeholder answers.

```bash
git clone <repository-url>
cd knowledge-base-assistant
npm run install:all
cp server/.env.example server/.env      # then fill in JWT_SECRET and ANTHROPIC_API_KEY
```

### Environment variables (`server/.env`)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `JWT_SECRET` | yes | | Token signing key, at least 32 characters |
| `MONGODB_URI` | no | `mongodb://127.0.0.1:27017/kb-assistant` | Database connection |
| `LLM_PROVIDER` | no | `claude` | `claude` |
| `ANTHROPIC_API_KEY` | for `claude` | | Claude API key |
| `ANTHROPIC_MODEL` | no | `claude-opus-5-6` | `claude-haiku-5-5` is much cheaper |
| `JWT_EXPIRES_IN` | no | `1d` | Token lifetime |
| `PORT` | no | `4000` | API port |
| `CORS_ORIGIN` | no | | Only if the client is on another origin (also set `VITE_API_URL` when building the client) |

Generate a secret with
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

### Running locally

```bash
cd server && npm run dev          # with a MongoDB server running
cd server && npm run dev:memory   # without one: downloads a MongoDB binary on first run
```

In a second terminal:

```bash
cd client && npm run dev          # http://localhost:5173
```

### Production build

```bash
npm run build && npm start        # API and UI together on http://localhost:4000
```

### Docker

Create a `.env` next to `docker-compose.yml` with `JWT_SECRET` and `ANTHROPIC_API_KEY`, then:

```bash
docker compose up --build         # http://localhost:4000
```

### Deployment

The `Dockerfile` builds one image serving both UI and API. On a host that runs
Dockerfiles (Render, Railway, Fly.io), point it at this repository, use a MongoDB
Atlas connection string for `MONGODB_URI`, and set `JWT_SECRET` and `ANTHROPIC_API_KEY`.

### Tests

```bash
npm test
```

Covers authentication, user isolation, upload validation, PDF extraction, the
question flow (with the mock model), retrieval, the Claude client's
retry and error handling, and a database outage. There are no frontend tests yet.

## API

All routes are under `/api`. Everything except signup, login and health needs
`Authorization: Bearer <token>`. Errors look like `{ "error": { "code", "message" } }`.

| Method and path | Purpose |
|---|---|
| `POST /signup`, `POST /login` | Return `{ token, user }` |
| `GET /me` | Current user |
| `GET /documents?search&type&sort&page&limit` | List documents |
| `POST /documents` | Upload (multipart field `file`, max 5 MB) |
| `GET /documents/:id` | Metadata and text preview |
| `DELETE /documents/:id` | Delete |
| `POST /ask` | `{ documentId, question }` |
| `GET /history?search&documentId&from&to&page&limit` | List conversations |
| `DELETE /history/:id` | Delete a conversation |
| `GET /dashboard` | Metrics |
| `GET /health` | Database status |

## Design decisions

- **Keyword retrieval (BM25) instead of embeddings.** No extra service, cost or index
  to keep in sync, and easy to explain and test. Documents under 16,000 characters are
  sent whole, so retrieval only matters for large files.
- **Only extracted text is stored**, not the original file.
- **History survives document deletion**; the document name is copied into each record.
- **One deployable service**, so no CORS setup is needed in production.

More detail is in [ARCHITECTURE.md](ARCHITECTURE.md).

## Known limitations

- Scanned (image-only) PDFs are rejected; there is no OCR.
- Retrieval matches words, not meaning: in a large document, "vacation" will not find "leave".
- Each question is independent; the model does not see earlier turns.
- The JWT is kept in `localStorage`, with no refresh or server-side revocation.
- The document dropdowns list at most 50 documents.

## Future improvements

- Embeddings with a vector index, combined with BM25
- Streaming answers and follow-up questions with context
- httpOnly refresh cookies and token revocation
- Object storage for originals and a background job for processing
- Ask across several documents, OCR, frontend tests, CI
