import { model, Schema } from 'mongoose';

export const DOC_TYPES = ['pdf', 'txt', 'md'] as const;
export type DocType = (typeof DOC_TYPES)[number];

const documentSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, maxlength: 255 },
    type: { type: String, enum: DOC_TYPES, required: true },
    size: { type: Number, required: true },
    pageCount: { type: Number },
    charCount: { type: Number, required: true },
    chunkCount: { type: Number, required: true },
  },
  { timestamps: { createdAt: 'uploadedAt', updatedAt: true } },
);

documentSchema.index({ owner: 1, uploadedAt: -1 });

export const DocumentModel = model('Document', documentSchema);
