import type { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { AppError } from '../errors.js';

function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  if (err instanceof multer.MulterError) {
    return err.code === 'LIMIT_FILE_SIZE'
      ? new AppError(413, 'FILE_TOO_LARGE', 'File is larger than the 5 MB limit')
      : new AppError(400, 'INVALID_UPLOAD', 'Upload exactly one file in the "file" field');
  }

  // body-parser errors carry a `type` property.
  const type = (err as { type?: string })?.type;
  if (type === 'entity.parse.failed') return new AppError(400, 'INVALID_JSON', 'Malformed JSON body');
  if (type === 'entity.too.large') return new AppError(413, 'BODY_TOO_LARGE', 'Request body is too large');

  const name = (err as Error)?.name ?? '';
  if (
    name === 'MongooseServerSelectionError' ||
    name === 'MongoNetworkError' ||
    name === 'MongoServerSelectionError' ||
    (err as Error)?.message?.includes('buffering timed out')
  ) {
    return new AppError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable. Please try again shortly.');
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return new AppError(400, 'VALIDATION_ERROR', err.message);
  }

  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong on our side');
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const appError = toAppError(err);
  if (appError.status >= 500) console.error(err);
  res.status(appError.status).json({
    error: { code: appError.code, message: appError.message, details: appError.details },
  });
};
