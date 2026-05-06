const Database = require('better-sqlite3');
const path = require('path');
require('dotenv').config();

const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.resolve(__dirname, '../../data/production.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(dbPath);
    // WALモード: プロセスが複数でも書き込み競合を防ぐ
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

module.exports = { getDb };
