import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let adapter = null;
let initPromise = null;

async function createAdapter() {
  if (env.DATABASE_URL) {
    const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
    await pool.query('SELECT 1');
    return {
      engine: 'postgresql-server',
      query: (text, params = []) => pool.query(text, params),
      exec: (sql) => pool.query(sql),
      transaction: async (fn) => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const res = await fn((text, params = []) => client.query(text, params));
          await client.query('COMMIT');
          return res;
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        } finally {
          client.release();
        }
      },
      close: () => pool.end(),
    };
  }

  const repositoryRoot = path.resolve(__dirname, '../../../');
  const configuredDataDir =
    process.env.PGLITE_DATA_DIR || path.join(repositoryRoot, 'data', 'pgdata_run_1798213589024');
  const pgDataDir =
    configuredDataDir === 'memory://' ? configuredDataDir : path.resolve(repositoryRoot, configuredDataDir);
  if (pgDataDir !== 'memory://') {
    fs.mkdirSync(pgDataDir, { recursive: true });
  }

  const pglite = new PGlite(pgDataDir === 'memory://' ? undefined : pgDataDir);
  try {
    await pglite.waitReady;
  } catch (err) {
    throw new Error(
      `[DB] Gagal membuka database PGlite di "${pgDataDir}". Backend dihentikan agar tidak berpindah ke database kosong. Detail: ${err.message}`
    );
  }
  console.info(`[DB] Menggunakan database PGlite: ${pgDataDir}`);

  let queue = Promise.resolve();
  const serialize = (fn) => {
    const next = queue.then(fn, fn);
    queue = next.catch(() => {});
    return next;
  };

  return {
    engine: 'postgresql-embedded',
    query: (text, params = []) =>
      serialize(async () => {
        try {
          return await pglite.query(text, params);
        } catch (err) {
          console.error('[DB Query Error]', err?.message, '| SQL:', String(text).slice(0, 200));
          throw err;
        }
      }),
    exec: (sql) => serialize(() => pglite.exec(sql)),
    transaction: (fn) =>
      serialize(() =>
        pglite.transaction(async (tx) => fn((text, params = []) => tx.query(text, params)))
      ),
    close: () => pglite.close(),
  };
}

export async function getDb() {
  if (adapter) return adapter;
  if (!initPromise) {
    initPromise = (async () => {
      adapter = await createAdapter();
      const migrationsDir = path.resolve(__dirname, './migrations');
      const files = fs
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith('.sql'))
        .sort();
      for (const file of files) {
        const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
        await adapter.exec(sql);
      }
      return adapter;
    })();
  }
  return initPromise;
}

export async function query(text, params = []) {
  const db = await getDb();
  return db.query(text, params);
}

export async function withTransaction(fn) {
  const db = await getDb();
  return db.transaction(fn);
}

export async function closeDb() {
  if (adapter) {
    await adapter.close();
    adapter = null;
    initPromise = null;
  }
}
