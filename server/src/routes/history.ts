import { Router } from 'express';
import { z } from 'zod';
import { notFound } from '../errors.js';
import { escapeRegex, objectId, pagination, parse } from '../middleware/validate.js';
import { ConversationModel } from '../models/Conversation.js';

const listSchema = z.object({
  search: z.string().trim().max(100).optional(),
  documentId: objectId.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  ...pagination,
});

export function historyRouter() {
  const router = Router();

  router.get('/', async (req, res) => {
    const q = parse(listSchema, req.query);
    const pattern = q.search ? { $regex: escapeRegex(q.search), $options: 'i' } : undefined;
    const filter = {
      owner: req.userId,
      ...(q.documentId && { document: q.documentId }),
      ...((q.from || q.to) && {
        createdAt: { ...(q.from && { $gte: q.from }), ...(q.to && { $lte: q.to }) },
      }),
      ...(pattern && { $or: [{ question: pattern }, { answer: pattern }, { documentName: pattern }] }),
    };
    const [items, total] = await Promise.all([
      ConversationModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .lean(),
      ConversationModel.countDocuments(filter),
    ]);
    res.json({ items, total, page: q.page, pages: Math.ceil(total / q.limit) });
  });

  router.delete('/:id', async (req, res) => {
    const id = parse(objectId, req.params.id);
    const deleted = await ConversationModel.findOneAndDelete({ _id: id, owner: req.userId });
    if (!deleted) throw notFound('Conversation');
    res.status(204).end();
  });

  return router;
}
