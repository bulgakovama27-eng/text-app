import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * Встроенный SQLite из Node: отдельная база не нужна.
 * Файл лежит в data/app.db и в git не попадает.
 */

let database: DatabaseSync | null = null;

export function databasePath(): string {
  const dir = process.env.DATA_DIR?.trim() || resolve(process.cwd(), "data");
  return resolve(dir, "app.db");
}

export function getDb(): DatabaseSync {
  if (database) return database;

  const file = databasePath();
  mkdirSync(dirname(file), { recursive: true });

  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
  `);

  database = db;
  return db;
}

/** Только для тестов: закрыть соединение и открыть заново. */
export function closeDb(): void {
  database?.close();
  database = null;
}
