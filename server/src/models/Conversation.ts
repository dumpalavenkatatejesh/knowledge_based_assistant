import { model, Schema } from 'mongoose';

const conversationSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    document: { type: Schema.Types.ObjectId, ref: 'Document', required: true },
    // Copied so history stays readable after the document is deleted.
    documentName: { type: String, required: true },
    question: { type: String, required: true, maxlength: 2000 },
    answer: { type: String, required: true },
    sources: [{ _id: false, index: Number, excerpt: String }],
    model: { type: String, required: true },
    latencyMs: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

conversationSchema.index({ owner: 1, createdAt: -1 });
conversationSchema.index({ owner: 1, document: 1, createdAt: -1 });

export const ConversationModel = model('Conversation', conversationSchema);
