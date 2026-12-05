import { getDb, closeDb } from './pool.js';

const db = await getDb();
console.log(`[Migration] PostgreSQL schema applied successfully (${db.engine}).`);
await closeDb();
