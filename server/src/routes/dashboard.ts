import { Router } from 'express';
import { Types } from 'mongoose';
import { ConversationModel } from '../models/Conversation.js';
import { DocumentModel } from '../models/Document.js';

export function dashboardRouter() {
  const router = Router();

  router.get('/', async (req, res) => {
    // Aggregation skips Mongoose casting, so the ObjectId must be built by hand.
    const owner = new Types.ObjectId(req.userId);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [byType, totalQuestions, questionsThisWeek, latency, recentUploads, recentQuestions] = await Promise.all([
      DocumentModel.aggregate<{ _id: string; count: number; bytes: number }>([
        { $match: { owner } },
        { $group: { _id: '$type', count: { $sum: 1 }, bytes: { $sum: '$size' } } },
      ]),
      ConversationModel.countDocuments({ owner }),
      ConversationModel.countDocuments({ owner, createdAt: { $gte: weekAgo } }),
      ConversationModel.aggregate<{ avg: number }>([
        { $match: { owner } },
        { $group: { _id: null, avg: { $avg: '$latencyMs' } } },
      ]),
      DocumentModel.find({ owner }).sort({ uploadedAt: -1 }).limit(5).lean(),
      ConversationModel.find({ owner }).sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    res.json({
      totalDocuments: byType.reduce((n, t) => n + t.count, 0),
      storageBytes: byType.reduce((n, t) => n + t.bytes, 0),
      documentsByType: Object.fromEntries(byType.map((t) => [t._id, t.count])),
      totalQuestions,
      questionsThisWeek,
      averageResponseMs: Math.round(latency[0]?.avg ?? 0),
      recentUploads,
      recentQuestions,
    });
  });

  return router;
}
