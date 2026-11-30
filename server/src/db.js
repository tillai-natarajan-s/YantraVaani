// SQLite storage using Node's built-in driver (no native build step needed in Docker).
const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(path.join(DATA_DIR, 'audio'), { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'yantravaani.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS factory (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  city TEXT
);
CREATE TABLE IF NOT EXISTS machines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  type TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('worker','supervisor','admin')),
  lang TEXT NOT NULL,
  pin TEXT NOT NULL,
  phone TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT DEFAULT (datetime('now'))
);
-- Every voice note on a machine: reports, tips, handovers, replies.
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  machine_id INTEGER REFERENCES machines(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  parent_id INTEGER REFERENCES notes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('report','tip','handover','reply')),
  issue_type TEXT,
  part TEXT,
  quantity INTEGER,
  urgency TEXT DEFAULT 'low',
  lang TEXT,
  transcript TEXT,
  translations TEXT DEFAULT '{}',
  audio_path TEXT,
  status TEXT DEFAULT 'open',      -- draft | open | resolved | unclear
  approved INTEGER DEFAULT 1,      -- tips need supervisor approval
  seen INTEGER DEFAULT 0,
  source TEXT DEFAULT 'rules',     -- llm | rules
  created_at TEXT DEFAULT (datetime('now')),
  resolved_at TEXT
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE IF NOT EXISTS heard (
  user_id INTEGER, note_id INTEGER, PRIMARY KEY (user_id, note_id)
);
`);

const q = {
  all: (sql, ...p) => db.prepare(sql).all(...p),
  get: (sql, ...p) => db.prepare(sql).get(...p),
  run: (sql, ...p) => db.prepare(sql).run(...p),
};

function getSetting(key) {
  const row = q.get('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : null;
}
function setSetting(key, value) {
  q.run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, value);
}

function parseNote(n) {
  if (!n) return n;
  return { ...n, translations: JSON.parse(n.translations || '{}'), approved: !!n.approved, seen: !!n.seen };
}

module.exports = { db, q, getSetting, setSetting, parseNote, DATA_DIR };
