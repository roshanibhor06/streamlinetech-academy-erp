import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_UPLOAD_ROOT = path.resolve(__dirname, '../uploads');

export function getUploadRoot() {
  const configured = (process.env.UPLOAD_DIR || '').trim();
  return configured ? path.resolve(process.cwd(), configured) : DEFAULT_UPLOAD_ROOT;
}

export function ensureUploadDirs() {
  const root = getUploadRoot();
  for (const sub of ['expenses', 'ca', 'receipts']) {
    fs.mkdirSync(path.join(root, sub), { recursive: true });
  }
  return root;
}

const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const ALLOWED_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const root = ensureUploadDirs();
    cb(null, path.join(root, 'expenses'));
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const base = path
      .basename(file.originalname || 'bill', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${Date.now()}-${base}${ext}`);
  },
});

const maxMb = Number(process.env.MAX_UPLOAD_MB || 10);

export const uploadExpenseBill = multer({
  storage,
  limits: { fileSize: maxMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME.has(file.mimetype) && !ALLOWED_EXT.has(ext)) {
      return cb(new Error('Only PDF, PNG, JPG, and WEBP supporting bills are allowed.'));
    }
    return cb(null, true);
  },
});
