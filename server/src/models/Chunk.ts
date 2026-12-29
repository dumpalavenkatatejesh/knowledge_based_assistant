import { model, Schema } from 'mongoose';

// Text lives outside the Document collection so that listing documents stays cheap
// and a large file never approaches MongoDB's 16 MB per-record limit.
const chunkSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  document: { type: Schema.Types.ObjectId, ref: 'Document', required: true },
  index: { type: Number, required: true },
  text: { type: String, required: true },
});

chunkSchema.index({ document: 1, index: 1 }, { unique: true });

export const ChunkModel = model('Chunk', chunkSchema);
