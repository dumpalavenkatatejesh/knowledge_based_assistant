import path from 'node:path';
import multer from 'multer';
import { AppError } from '../errors.js';
import type { DocType } from '../models/Document.js';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

const EXTENSIONS: Record<string, DocType> = {
  '.pdf': 'pdf',
  '.txt': 'txt',
  '.md': 'md',
  '.markdown': 'md',
};

export const typeFromName = (name: string) => EXTENSIONS[path.extname(name).toLowerCase()];

// Files are processed in memory and only their extracted text is stored.
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 0 },
  defParamCharset: 'utf8', // otherwise non-ASCII filenames arrive garbled
  fileFilter: (_req, file, cb) => {
    if (!typeFromName(file.originalname)) {
      cb(new AppError(415, 'UNSUPPORTED_TYPE', 'Only PDF, TXT and Markdown files are supported'));
      return;
    }
    cb(null, true);
  },
});
