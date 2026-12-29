import { model, Schema, type Types } from 'mongoose';

export const DOC_TYPES = ['pdf', 'txt', 'md'] as const;
export type DocType = (typeof DOC_TYPES)[number];

export interface StoredDocument {
  owner: Types.ObjectId;
  name: string;
  type: DocType;
  size: number;
  pageCount?: number;
  charCount: number;
  chunkCount: number;
  uploadedAt: Date;
  updatedAt: Date;
}

// The explicit interface is needed: Mongoose cannot infer field types
// when the createdAt timestamp is renamed.
const documentSchema = new Schema<StoredDocument>(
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

export const DocumentModel = model<StoredDocument>('Document', documentSchema);
