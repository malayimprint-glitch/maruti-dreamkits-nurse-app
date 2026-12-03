export { db, DB_PATH, PRIVATE_UPLOAD_DIR, runInTransaction } from './db/connection';
export { runMigrations, getAppliedMigrations } from './db/migrations';
export { seedInitialDataIfEmpty } from './db/seed';
export { generateCode, hashPasswordSync } from './utils/helpers';

import { runMigrations } from './db/migrations';
import { seedInitialDataIfEmpty } from './db/seed';

export function initDatabase() {
  const result = runMigrations();
  seedInitialDataIfEmpty();
  return result;
}
