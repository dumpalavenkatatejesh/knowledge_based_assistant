import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { notFound } from '../errors.js';
import { objectId, parse } from '../middleware/validate.js';
import { ChunkModel } from '../models/Chunk.js';
import { ConversationModel } from '../models/Conversation.js';
import { DocumentModel } from '../models/Document.js';
import { askModel } from '../services/llm.js';
import { selectContext } from '../services/retrieve.js';

const askSchema = z.object({
  documentId: objectId,
  question: z.string().trim().min(3, 'Question is too short').max(1000, 'Question is too long'),
});

export function askRouter() {
  const router = Router();
  // Per user, because each call costs money or quota.
  const limiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    keyGenerator: (req) => req.userId,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many questions. Wait a minute and try again.' } },
  });

  router.post('/', limiter, async (req, res) => {
    const { documentId, question } = parse(askSchema, req.body);
    const doc = await DocumentModel.findOne({ _id: documentId, owner: req.userId }).lean();
    if (!doc) throw notFound('Document');

    const chunks = await ChunkModel.find({ document: doc._id }).sort({ index: 1 }).lean();
    const passages = selectContext(question, chunks);

    const started = Date.now();
    // A failed call throws here, so history only holds answered questions.
    const { answer, model } = await askModel(doc.name, passages, question);

    const conversation = await ConversationModel.create({
      owner: req.userId,
      document: doc._id,
      documentName: doc.name,
      question,
      answer,
      sources: passages.slice(0, 8).map((p) => ({ index: p.index, excerpt: p.text.slice(0, 200) })),
      model,
      latencyMs: Date.now() - started,
    });
    res.status(201).json({ conversation });
  });

  return router;
}
