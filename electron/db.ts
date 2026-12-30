import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { app, safeStorage } from 'electron';

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) initDb();
  return _db!;
}

export function getDbPath(): string {
  return path.join(app.getPath('userData'), 'legal-tasks.db');
}

export function initDb(dbPath?: string): Database.Database {
  const finalPath = dbPath || getDbPath();
  fs.mkdirSync(path.dirname(finalPath), { recursive: true });
  _db = new Database(finalPath);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  _db.exec(`
    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      position TEXT,
      email TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      assignee_id INTEGER,
      due_at TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'normal',
      status TEXT NOT NULL DEFAULT 'new',
      reminder_before_minutes INTEGER,
      comment TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (assignee_id) REFERENCES employees(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS email_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER,
      recipient TEXT,
      reminder_type TEXT,
      sent_at TEXT NOT NULL,
      status TEXT NOT NULL,
      error TEXT
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_at);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_email_log_task ON email_log(task_id, reminder_type);
  `);
  return _db;
}

export function getSettings(): Record<string, string> {
  const rows = getDb().prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  const out: Record<string, string> = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, value);
}

/** Сохранение пароля SMTP: шифруем через safeStorage, если доступно. */
export function saveSmtpPassword(password: string): { encrypted: boolean } {
  const available = safeStorage.isEncryptionAvailable();
  if (available) {
    const enc = safeStorage.encryptString(password);
    setSetting('smtp_password_enc', enc.toString('base64'));
    setSetting('smtp_password_encrypted', '1');
    return { encrypted: true };
  }
  // Fallback: храним как есть (предупреждение отобразит UI)
  setSetting('smtp_password_enc', Buffer.from(password, 'utf-8').toString('base64'));
  setSetting('smtp_password_encrypted', '0');
  return { encrypted: false };
}

export function getSmtpPassword(): string {
  const s = getSettings();
  const enc = s.smtp_password_enc;
  if (!enc) return '';
  if (s.smtp_password_encrypted === '1' && safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(Buffer.from(enc, 'base64'));
    } catch {
      return '';
    }
  }
  try {
    return Buffer.from(enc, 'base64').toString('utf-8');
  } catch {
    return '';
  }
}

export function closeDb(): void {
  if (_db) {
    try { _db.close(); } catch {}
    _db = null;
  }
}