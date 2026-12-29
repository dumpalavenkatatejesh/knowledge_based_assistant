# Debug notes

Issues actually encountered while building this project.

## 1. Server did not type-check after renaming a timestamp

**Problem.** `tsc` reported "No overload matches this call" on `DocumentModel.find({ owner })`
and on `ChunkModel.deleteMany({ document: doc._id })`.

**Root cause.** The schema used `timestamps: { createdAt: 'uploadedAt' }`. Mongoose's type
inference produced a broken document type, with every field typed like a date.

**Investigation.** The first error showed a filter type of `{ [x: string]: NativeDate }`,
which does not match the schema. That pointed at inference for the Document model, not at
the queries. The other errors were `doc._id` being `unknown` for the same reason.

**Solution.** Declared a `StoredDocument` interface and passed it to `Schema` and `model`.

## 2. Dashboard showed a dash for average response time

**Problem.** After asking a question, "Avg. response" still showed `—`.

**Root cause.** The mock model answers in under a millisecond, so the average was `0`.
The UI used `averageResponseMs ? … : '—'`, which treats `0` as "no data".

**Investigation.** Seen while checking the dashboard in the browser: "Questions asked" was 1
but the average was empty, so the data existed and the condition was wrong.

**Solution.** The condition now tests `totalQuestions`.

## 3. Deprecation warning from express-rate-limit

**Problem.** Tests printed `WRN_ERL_DEPRECATED_DEFAULT_EXPORT`.

**Root cause.** Version 8 deprecates the default import used in the two route files.

**Investigation.** The warning names the replacement.

**Solution.** Switched to `import { rateLimit } from 'express-rate-limit'`.

## 4. Docker Compose could not start the app container

**Problem.** `ports are not available: exposing port TCP 0.0.0.0:4000`.

**Root cause.** The local development server was still listening on port 4000.

**Investigation.** The image built and MongoDB became healthy; only the port binding failed.

**Solution.** Stopped the development server and ran `docker compose up` again.
