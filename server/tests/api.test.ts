import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDb } from '../src/db.js';

let mongo: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri());
  await mongoose.connection.syncIndexes();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

async function signup(email: string) {
  const res = await request(app).post('/api/signup').send({ name: 'Test', email, password: 'password123' });
  return { token: res.body.token as string, userId: res.body.user.id as string };
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Builds a one page PDF containing the given line. */
function makePdf(line: string) {
  const stream = `BT /F1 12 Tf 72 720 Td (${line}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

describe('authentication', () => {
  it('registers, rejects a duplicate email and logs in', async () => {
    await signup('a@example.com');
    const dup = await request(app)
      .post('/api/signup')
      .send({ name: 'Again', email: 'A@Example.com', password: 'password123' });
    expect(dup.status).toBe(409);

    const ok = await request(app).post('/api/login').send({ email: 'a@example.com', password: 'password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.user).not.toHaveProperty('passwordHash');

    const bad = await request(app).post('/api/login').send({ email: 'a@example.com', password: 'wrong-pass' });
    expect(bad.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('validates input and rejects query objects used for injection', async () => {
    const short = await request(app).post('/api/signup').send({ name: 'x', email: 'b@example.com', password: '1' });
    expect(short.status).toBe(400);
    const injection = await request(app).post('/api/login').send({ email: { $ne: null }, password: 'x' });
    expect(injection.status).toBe(400);
  });

  it('protects routes and reports expired tokens distinctly', async () => {
    expect((await request(app).get('/api/documents')).status).toBe(401);
    const expired = jwt.sign({ exp: 1 }, process.env.JWT_SECRET!, { subject: 'a'.repeat(24) });
    const res = await request(app).get('/api/documents').set(auth(expired));
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('answers malformed JSON with 400', async () => {
    const res = await request(app).post('/api/login').set('content-type', 'application/json').send('{bad');
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});

describe('documents, questions, history and dashboard', () => {
  it('runs the whole flow and isolates users', async () => {
    const owner = await signup('owner@example.com');
    const other = await signup('other@example.com');

    const uploaded = await request(app)
      .post('/api/documents')
      .set(auth(owner.token))
      .attach('file', Buffer.from('# Leave policy\n\nEmployees get 18 annual leave days.'), 'handbook.md');
    expect(uploaded.status).toBe(201);
    const id = uploaded.body.document._id;

    const asked = await request(app)
      .post('/api/ask')
      .set(auth(owner.token))
      .send({ documentId: id, question: 'What is the leave policy?' });
    expect(asked.status).toBe(201);
    expect(asked.body.conversation.answer).toContain('18 annual leave days');

    const history = await request(app).get('/api/history?search=leave').set(auth(owner.token));
    expect(history.body.total).toBe(1);

    const stats = await request(app).get('/api/dashboard').set(auth(owner.token));
    expect(stats.body).toMatchObject({ totalDocuments: 1, totalQuestions: 1 });

    for (const res of [
      await request(app).get(`/api/documents/${id}`).set(auth(other.token)),
      await request(app).delete(`/api/documents/${id}`).set(auth(other.token)),
      await request(app).post('/api/ask').set(auth(other.token)).send({ documentId: id, question: 'Leave days?' }),
    ]) {
      expect(res.status).toBe(404);
    }
    expect((await request(app).get('/api/history').set(auth(other.token))).body.total).toBe(0);

    expect((await request(app).delete(`/api/documents/${id}`).set(auth(owner.token))).status).toBe(204);
    const after = await request(app).get('/api/history').set(auth(owner.token));
    expect(after.body.items[0].documentName).toBe('handbook.md');
  });

  it('extracts text from a PDF and keeps non-ASCII file names', async () => {
    const { token } = await signup('pdf@example.com');
    const res = await request(app)
      .post('/api/documents')
      .set(auth(token))
      .attach('file', makePdf('Office opens at nine'), 'règlement.pdf');
    expect(res.status).toBe(201);
    expect(res.body.document).toMatchObject({ name: 'règlement.pdf', pageCount: 1 });
    const preview = await request(app).get(`/api/documents/${res.body.document._id}`).set(auth(token));
    expect(preview.body.preview).toContain('Office opens at nine');
  });

  it.each([
    ['image.png', Buffer.from('hello'), 415, 'UNSUPPORTED_TYPE'],
    ['fake.pdf', Buffer.from('not a pdf'), 422, 'UNREADABLE_FILE'],
    ['binary.txt', Buffer.from([1, 0, 2]), 422, 'UNREADABLE_FILE'],
    ['empty.txt', Buffer.from('   '), 422, 'UNREADABLE_FILE'],
    ['huge.txt', Buffer.alloc(5 * 1024 * 1024 + 1, 'a'), 413, 'FILE_TOO_LARGE'],
  ])('rejects %s', async (name, content, status, code) => {
    const { token } = await signup(`${name}@example.com`);
    const res = await request(app).post('/api/documents').set(auth(token)).attach('file', content, name);
    expect(res.status).toBe(status);
    expect(res.body.error.code).toBe(code);
  });
});

// Keep this block last: it takes the database down.
describe('database outage', () => {
  it('responds 503 with a readable message', async () => {
    const { token } = await signup('outage@example.com');
    await mongo.stop();
    const res = await request(app).get('/api/documents').set(auth(token));
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DATABASE_UNAVAILABLE');
    expect((await request(app).get('/api/health')).status).toBe(503);
  }, 30_000);
});
