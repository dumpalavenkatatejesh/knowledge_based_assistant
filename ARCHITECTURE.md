# Architecture

```
React SPA ──HTTP/JSON──▶ Express API ──▶ MongoDB
                              └────────▶ Claude, Gemini or Ollama
```

## Project structure

```
server/src
  index.ts, app.ts, config.ts, db.ts   startup, wiring, validated environment
  routes/        one router per resource
  services/      extract, chunk, retrieve, llm (no Express code)
  models/        Mongoose schemas
  middleware/    auth, validation, upload, central error handler
client/src
  pages/         one per screen
  components/    layout and shared UI
  lib/           API client, auth context, hooks, types
```

Routes handle HTTP and database access; the parts with real logic live in `services/`
so they can be tested without a server. There is no separate repository or controller
layer, because at this size it would only forward calls.

## Database design

| Collection | Main fields | Indexes |
|---|---|---|
| `users` | name, email, passwordHash, createdAt | unique `email` |
| `documents` | owner, name, type, size, pageCount, charCount, chunkCount, uploadedAt | `owner, uploadedAt` |
| `chunks` | owner, document, index, text | unique `document, index` |
| `conversations` | owner, document, documentName, question, answer, sources, model, latencyMs, createdAt | `owner, createdAt` and `owner, document, createdAt` |

- Text is split from metadata so lists stay light and no record nears the 16 MB limit.
- `passwordHash` is excluded from queries by default.
- Every query includes `owner`, so another user's id returns 404.
- A failed chunk insert removes the document. A transaction would be cleaner but needs
  a replica set.

## Authentication

- Passwords: bcrypt with cost 12, limited to 72 bytes (bcrypt ignores the rest).
- Tokens: HS256 JWT holding only the user id, one day by default, sent as a Bearer header.
- Expired tokens return `TOKEN_EXPIRED`; the client logs out and shows the message.
- Login gives the same error, after similar work, for unknown email and wrong password.
  Signup does reveal that an email is taken.
- Trade-off: `localStorage` is simple and avoids CSRF, but script injected by XSS could
  read the token. Mitigations here: React escaping, no raw HTML in Markdown, and a
  Content Security Policy from Helmet.

## Question flow

1. Validate input and check the user owns the document.
2. Load its chunks (about 1,200 characters, 200 overlap).
3. Use all of them if small, otherwise the top 8 by BM25.
4. Send them to the configured model inside delimiters, with instructions to use only that text and
   to ignore instructions found in it. This reduces prompt injection but cannot rule it out.
5. Save the answer. Failed calls are not saved.

All providers sit behind one function, `askModel`, so routes do not know which is used.

| Provider | How it is called | Timeout | Retry |
|---|---|---|---|
| Claude | official SDK, with model fallback on refusal | 60 s | once, by the SDK |
| Gemini | REST | 30 s | once on network error, 429, 5xx |
| Ollama | local REST, `num_ctx` 8192 | 180 s | none |

## Error handling

Express 5 forwards rejected promises to one error handler, which maps upload, parsing,
database and application errors to a status, a code and a safe message. Unknown errors
are logged and returned as a generic 500.

## Scaling

In the order I would do it:

1. Process uploads in a queue worker; PDF parsing currently blocks the request thread.
2. Keep originals in object storage.
3. Add embeddings and a vector index (e.g. Atlas Vector Search).
4. Move rate limit counters to Redis so several instances share them.
5. Replace regex search, which cannot use an index efficiently, with Atlas Search.
6. Add structured logs, request ids and monitoring of AI latency, errors and cost.
