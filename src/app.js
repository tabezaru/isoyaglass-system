require('dotenv').config();
const express = require('express');
const path = require('path');
const { migrate } = require('./db/migrate');
const errorHandler = require('./middleware/errorHandler');
const { getDb } = require('./db/index');
const { daily: dailyReport } = require('./controllers/reportController');
const layout = require('../config/layout.json');

// DB初期化
migrate();

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));

// API routes
app.use('/api/submissions', require('./routes/submissions'));

// 製品マスタ
const productsPath = path.join(__dirname, '../config/products.json');

app.get('/api/products', (_req, res) => {
  delete require.cache[require.resolve(productsPath)];
  res.json(require(productsPath));
});

app.post('/api/products', (req, res) => {
  const { name, group } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: '製品名を入力してください。' });
  }
  if (!group || !group.trim()) {
    return res.status(400).json({ success: false, message: 'グループを選択してください。' });
  }

  delete require.cache[require.resolve(productsPath)];
  const data = require(productsPath);

  // 重複チェック
  for (const g of data.groups) {
    if (g.products.includes(name.trim())) {
      return res.status(409).json({ success: false, message: `「${name.trim()}」はすでに登録されています。` });
    }
  }

  // グループに追加（なければ新規作成）
  const existing = data.groups.find(g => g.label === group.trim());
  if (existing) {
    existing.products.push(name.trim());
  } else {
    data.groups.push({ label: group.trim(), products: [name.trim()] });
  }

  const fs = require('fs');
  fs.writeFileSync(productsPath, JSON.stringify(data, null, 2), 'utf8');

  res.json({ success: true, message: `「${name.trim()}」を登録しました。`, data });
});
app.use('/api/reports', require('./routes/reports'));
app.use('/api/ocr', require('./routes/ocr'));
app.use('/api/pdf', require('./routes/pdf'));

// ヘルスチェック
app.get('/api/health', (req, res) => {
  try {
    getDb().prepare('SELECT 1').get();
    res.json({ success: true, status: 'ok', db: 'connected', timestamp: new Date().toISOString() });
  } catch {
    res.status(500).json({ success: false, status: 'error', db: 'disconnected' });
  }
});

// Puppeteer用 内部プレビューエンドポイント
app.get('/internal/pdf-preview', async (req, res, next) => {
  try {
    const { date } = req.query;
    const db = getDb();
    const rows = db.prepare(
      'SELECT * FROM productions WHERE production_date = ? ORDER BY line, shift, slot'
    ).all(date || '');

    const { enrichRecord } = require('./services/calculator');
    const enriched = rows.map(enrichRecord);

    // グリッド構築
    const grid = {};
    for (const line of layout.lines) {
      grid[line] = {};
      for (const shift of layout.shifts) {
        grid[line][shift] = [];
      }
    }
    for (const r of enriched) {
      if (grid[r.line]) grid[r.line][r.shift].push(r);
    }

    res.sendFile(path.join(__dirname, '../templates/report-pdf.html'));
  } catch (err) {
    next(err);
  }
});

// PDFプレビュー用APIエンドポイント (テンプレートからfetchで使う)
app.get('/internal/pdf-data', (req, res, next) => {
  try {
    const { date } = req.query;
    const db = getDb();
    const rows = db.prepare(
      'SELECT * FROM productions WHERE production_date = ? ORDER BY line, shift, slot'
    ).all(date || '');

    const { enrichRecord } = require('./services/calculator');
    const enriched = rows.map(enrichRecord);

    const grid = {};
    for (const line of layout.lines) {
      grid[line] = {};
      for (const shift of layout.shifts) {
        grid[line][shift] = { slots: [], totals: null };
      }
    }
    for (const r of enriched) {
      if (grid[r.line]) grid[r.line][r.shift].slots.push(r);
    }

    // ライン×直の合計
    for (const line of layout.lines) {
      for (const shift of layout.shifts) {
        const slots = grid[line][shift].slots;
        if (slots.length > 0) {
          const t = slots.reduce((a, s) => ({
            kensa_num: a.kensa_num + s.kensa_num,
            total_defects: a.total_defects + s.total_defects,
            kbi_haki: a.kbi_haki + s.kbi_haki,
            qrc_haki: a.qrc_haki + s.qrc_haki,
            mokushi_haki: a.mokushi_haki + s.mokushi_haki,
            kansei_num: a.kansei_num + s.kansei_num,
            sairyu_num: a.sairyu_num + s.sairyu_num,
            unknown_count: a.unknown_count + s.unknown_count,
          }), { kensa_num:0, total_defects:0, kbi_haki:0, qrc_haki:0, mokushi_haki:0, kansei_num:0, sairyu_num:0, unknown_count:0 });
          t.defect_rate_display = t.kensa_num > 0 ? (t.total_defects / t.kensa_num * 100).toFixed(2) + '%' : '-';
          grid[line][shift].totals = t;
        }
      }
    }

    res.json({ date, grid, lines: layout.lines, shifts: layout.shifts });
  } catch (err) {
    next(err);
  }
});

// SPA fallback
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/admin.html'));
});

app.use(errorHandler);

module.exports = app;
