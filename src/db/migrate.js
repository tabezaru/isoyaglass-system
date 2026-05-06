const { getDb } = require('./index');

function migrate() {
  const db = getDb();

  // v1: 初期スキーマ
  db.exec(`
    CREATE TABLE IF NOT EXISTS productions (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      production_date TEXT    NOT NULL,
      raw_date        TEXT    NOT NULL,
      submitted_at    TEXT    NOT NULL,
      line            TEXT    NOT NULL CHECK(line IN ('1F','2F','3F')),
      shift           TEXT    NOT NULL CHECK(shift IN ('1直','2直','3直')),
      slot            INTEGER NOT NULL CHECK(slot >= 1),
      product_name    TEXT    NOT NULL DEFAULT '',
      kaiten_num      INTEGER NOT NULL DEFAULT 0,
      kensa_num       INTEGER NOT NULL DEFAULT 0,
      mokushi_haki    INTEGER NOT NULL DEFAULT 0,
      kansei_num      INTEGER NOT NULL DEFAULT 0,
      created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_productions_unique_slot
      ON productions(production_date, line, shift, slot);

    CREATE INDEX IF NOT EXISTS idx_productions_date
      ON productions(production_date);

    CREATE INDEX IF NOT EXISTS idx_productions_date_line_shift
      ON productions(production_date, line, shift);

    CREATE INDEX IF NOT EXISTS idx_productions_submitted_at
      ON productions(submitted_at);

    CREATE TABLE IF NOT EXISTS ocr_logs (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      requested_at    TEXT    NOT NULL DEFAULT (datetime('now')),
      image_filename  TEXT,
      raw_response    TEXT,
      good_count      INTEGER,
      defect_count    INTEGER,
      confidence      TEXT,
      error           TEXT
    );

    CREATE TABLE IF NOT EXISTS config_overrides (
      key         TEXT PRIMARY KEY,
      value       TEXT NOT NULL,
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // v2: slot制約を slot IN (1,2) → slot >= 1 に緩和
  // 旧テーブルが古い制約を持っている場合はリネーム→再作成
  try {
    const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='productions'").get();
    if (tableInfo && tableInfo.sql && tableInfo.sql.includes('slot IN (1,2)')) {
      db.exec(`
        ALTER TABLE productions RENAME TO productions_v1;

        CREATE TABLE productions (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          production_date TEXT    NOT NULL,
          raw_date        TEXT    NOT NULL,
          submitted_at    TEXT    NOT NULL,
          line            TEXT    NOT NULL CHECK(line IN ('1F','2F','3F')),
          shift           TEXT    NOT NULL CHECK(shift IN ('1直','2直','3直')),
          slot            INTEGER NOT NULL CHECK(slot >= 1),
          product_name    TEXT    NOT NULL DEFAULT '',
          kaiten_num      INTEGER NOT NULL DEFAULT 0,
          kensa_num       INTEGER NOT NULL DEFAULT 0,
          mokushi_haki    INTEGER NOT NULL DEFAULT 0,
          kansei_num      INTEGER NOT NULL DEFAULT 0,
          created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
        );

        INSERT INTO productions
          (id, production_date, raw_date, submitted_at, line, shift, slot,
           product_name, kaiten_num, kensa_num, mokushi_haki, kansei_num, created_at)
        SELECT
          id, production_date, raw_date, submitted_at, line, shift, slot,
          product_name, kaiten_num, kensa_num, mokushi_haki, kansei_num, created_at
        FROM productions_v1;
        DROP TABLE productions_v1;

        CREATE UNIQUE INDEX IF NOT EXISTS idx_productions_unique_slot
          ON productions(production_date, line, shift, slot);
        CREATE INDEX IF NOT EXISTS idx_productions_date
          ON productions(production_date);
        CREATE INDEX IF NOT EXISTS idx_productions_date_line_shift
          ON productions(production_date, line, shift);
        CREATE INDEX IF NOT EXISTS idx_productions_submitted_at
          ON productions(submitted_at);
      `);
      console.log('DB migration v2: slot制約を緩和しました');
    }
  } catch (err) {
    console.error('Migration v2 error (無視して続行):', err.message);
  }

  // v3: 不要なカラムを削除 (rare_haki, kbi_haki, qrc_haki, sairyu_num)
  try {
    const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='productions'").get();
    if (tableInfo && tableInfo.sql && tableInfo.sql.includes('rare_haki')) {
      db.exec(`
        ALTER TABLE productions RENAME TO productions_v2;

        CREATE TABLE productions (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          production_date TEXT    NOT NULL,
          raw_date        TEXT    NOT NULL,
          submitted_at    TEXT    NOT NULL,
          line            TEXT    NOT NULL CHECK(line IN ('1F','2F','3F')),
          shift           TEXT    NOT NULL CHECK(shift IN ('1直','2直','3直')),
          slot            INTEGER NOT NULL CHECK(slot >= 1),
          product_name    TEXT    NOT NULL DEFAULT '',
          kaiten_num      INTEGER NOT NULL DEFAULT 0,
          kensa_num       INTEGER NOT NULL DEFAULT 0,
          mokushi_haki    INTEGER NOT NULL DEFAULT 0,
          kansei_num      INTEGER NOT NULL DEFAULT 0,
          created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
        );

        INSERT INTO productions
          (id, production_date, raw_date, submitted_at, line, shift, slot,
           product_name, kaiten_num, kensa_num, mokushi_haki, kansei_num, created_at)
        SELECT
          id, production_date, raw_date, submitted_at, line, shift, slot,
          product_name, kaiten_num, kensa_num, mokushi_haki, kansei_num, created_at
        FROM productions_v2;

        DROP TABLE productions_v2;

        CREATE UNIQUE INDEX IF NOT EXISTS idx_productions_unique_slot
          ON productions(production_date, line, shift, slot);
        CREATE INDEX IF NOT EXISTS idx_productions_date
          ON productions(production_date);
        CREATE INDEX IF NOT EXISTS idx_productions_date_line_shift
          ON productions(production_date, line, shift);
        CREATE INDEX IF NOT EXISTS idx_productions_submitted_at
          ON productions(submitted_at);
      `);
      console.log('DB migration v3: 不要なカラムを削除しました');
    }
  } catch (err) {
    console.error('Migration v3 error (無視して続行):', err.message);
  }

  console.log('DB migration complete');
}

module.exports = { migrate };
