import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const DB_PATH = process.env.SQLITE_DB_PATH
  ? path.resolve(process.cwd(), process.env.SQLITE_DB_PATH)
  : path.join(DATA_DIR, 'maruti_dreamkits.sqlite');

export const PRIVATE_UPLOAD_DIR = process.env.PRIVATE_UPLOAD_DIR
  ? path.resolve(process.cwd(), process.env.PRIVATE_UPLOAD_DIR)
  : path.resolve(process.cwd(), 'private_uploads');

if (!fs.existsSync(path.dirname(DB_PATH))) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
}
if (!fs.existsSync(PRIVATE_UPLOAD_DIR)) {
  fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });
}

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

export function runInTransaction<T>(fn: () => T): T {
  const tx = db.transaction(fn);
  return tx();
}
