import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { PRIVATE_UPLOAD_DIR } from '../db/connection';
import { AppError } from '../utils/errors';

const ALLOWED_DOC_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/jpg']);
const ALLOWED_PHOTO_MIMES = new Set(['image/jpeg', 'image/png', 'image/jpg']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });
    cb(null, PRIVATE_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^.a-z0-9]/g, '') || '.bin';
    const randomName = `${Date.now()}_${crypto.randomBytes(12).toString('hex')}${ext}`;
    cb(null, randomName);
  },
});

export const documentUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_DOC_MIMES.has(file.mimetype)) {
      cb(new AppError(400, 'Only PDF, JPG, and PNG documents are permitted.', 'INVALID_FILE_TYPE') as any);
      return;
    }
    cb(null, true);
  },
});

export const photoUpload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_PHOTO_MIMES.has(file.mimetype)) {
      cb(new AppError(400, 'Profile photo must be a JPG or PNG image.', 'INVALID_FILE_TYPE') as any);
      return;
    }
    cb(null, true);
  },
});

export function removeUploadedFileSafe(filePath?: string | null): void {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Non-fatal cleanup
  }
}
