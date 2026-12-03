import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';

export function apiNotFoundHandler(_req: Request, res: Response) {
  res.status(404).json({
    ok: false,
    code: 'NOT_FOUND',
    error: 'API endpoint not found.',
  });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return;

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      ok: false,
      code: err.code,
      error: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    const first = err.issues[0];
    res.status(400).json({
      ok: false,
      code: 'VALIDATION_ERROR',
      error: first?.message || 'Validation failed.',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the maximum allowed size limit.'
        : err.message || 'File upload failed.';
    res.status(400).json({
      ok: false,
      code: 'UPLOAD_ERROR',
      error: message,
    });
    return;
  }

  // SQLite constraint errors
  const anyErr = err as { code?: string; message?: string };
  if (anyErr?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    res.status(409).json({
      ok: false,
      code: 'DUPLICATE_RECORD',
      error: 'A record with this unique value already exists.',
    });
    return;
  }
  if (anyErr?.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    res.status(400).json({
      ok: false,
      code: 'FOREIGN_KEY_ERROR',
      error: 'Referenced record does not exist.',
    });
    return;
  }

  console.error('[API Error]', err);
  res.status(500).json({
    ok: false,
    code: 'INTERNAL_SERVER_ERROR',
    error: 'An unexpected server error occurred. Please try again.',
  });
}
