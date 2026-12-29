import { Router } from 'express';
import { z } from 'zod';
import { AppError, notFound } from '../errors.js';
import { typeFromName, upload } from '../middleware/upload.js';
import { escapeRegex, objectId, pagination, parse } from '../middleware/validate.js';
import { ChunkModel } from '../models/Chunk.js';
import { DOC_TYPES, DocumentModel } from '../models/Document.js';
import { chunkText } from '../services/chunk.js';
import { extractContent } from '../services/extract.js';

const listSchema = z.object({
  search: z.string().trim().max(100).optional(),
  type: z.enum(DOC_TYPES).optional(),
  sort: z.enum(['newest', 'oldest', 'name']).default('newest'),
  ...pagination,
});

const SORTS = { newest: { uploadedAt: -1 }, oldest: { uploadedAt: 1 }, name: { name: 1 } } as const;

const MAX_PREVIEW_CHARS = 20_000;

export function documentsRouter() {
  const router = Router();

  router.get('/', async (req, res) => {
    const q = parse(listSchema, req.query);
    const filter = {
      owner: req.userId,
      ...(q.type && { type: q.type }),
      ...(q.search && { name: { $regex: escapeRegex(q.search), $options: 'i' } }),
    };
    const [items, total] = await Promise.all([
      DocumentModel.find(filter)
        .sort(SORTS[q.sort])
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .lean(),
      DocumentModel.countDocuments(filter),
    ]);
    res.json({ items, total, page: q.page, pages: Math.ceil(total / q.limit) });
  });

  router.post('/', upload.single('file'), async (req, res) => {
    const file = req.file;
    if (!file) throw new AppError(400, 'INVALID_UPLOAD', 'Choose a file to upload');
    const type = typeFromName(file.originalname);
    const { text, pageCount } = await extractContent(file.buffer, type);
    const chunks = chunkText(text);

    const doc = await DocumentModel.create({
      owner: req.userId,
      name: file.originalname.slice(-255),
      type,
      size: file.size,
      pageCount,
      charCount: text.length,
      chunkCount: chunks.length,
    });
    try {
      await ChunkModel.insertMany(
        chunks.map((chunk, index) => ({ owner: req.userId, document: doc._id, index, text: chunk })),
      );
    } catch (err) {
      // Avoid leaving a document that can never be queried.
      await Promise.allSettled([ChunkModel.deleteMany({ document: doc._id }), doc.deleteOne()]);
      throw err;
    }
    res.status(201).json({ document: doc });
  });

  // Every lookup filters by owner, so another user's id behaves like a missing one.
  router.get('/:id', async (req, res) => {
    const id = parse(objectId, req.params.id);
    const doc = await DocumentModel.findOne({ _id: id, owner: req.userId }).lean();
    if (!doc) throw notFound('Document');

    const chunks = await ChunkModel.find({ document: doc._id }).sort({ index: 1 }).limit(30).lean();
    const preview = stitch(chunks.map((c) => c.text)).slice(0, MAX_PREVIEW_CHARS);
    res.json({ document: doc, preview, truncated: preview.length < doc.charCount * 0.98 });
  });

  router.delete('/:id', async (req, res) => {
    const id = parse(objectId, req.params.id);
    const doc = await DocumentModel.findOneAndDelete({ _id: id, owner: req.userId });
    if (!doc) throw notFound('Document');
    await ChunkModel.deleteMany({ document: doc._id });
    res.status(204).end();
  });

  return router;
}

/** Rejoins chunks for preview, dropping the text repeated by the chunk overlap. */
export function stitch(chunks: string[]) {
  return chunks.reduce((out, next) => {
    if (!out) return next;
    for (let size = Math.min(300, next.length, out.length); size >= 20; size--) {
      if (out.endsWith(next.slice(0, size))) return out + next.slice(size);
    }
    return `${out}\n${next}`;
  }, '');
}
