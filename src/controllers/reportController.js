const { getDb } = require('../db/index');
const { enrichRecord } = require('../services/calculator');
const { messages } = require('../utils/japaneseErrors');
const layout = require('../../config/layout.json');

/**
 * GET /api/reports/daily?date=YYYY-MM-DD
 * ライン×直ごとの集計ビュー
 */
function daily(req, res, next) {
  try {
    const db = getDb();
    const { date } = req.query;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: '日付を YYYY-MM-DD 形式で指定してください。' });
    }

    const rows = db.prepare(
      'SELECT * FROM productions WHERE production_date = ? ORDER BY line, shift, slot'
    ).all(date);

    // ライン×直 のグリッドに整形
    const grid = {};
    for (const line of layout.lines) {
      grid[line] = {};
      for (const shift of layout.shifts) {
        grid[line][shift] = { slots: [], totals: null };
      }
    }

    for (const row of rows) {
      const enriched = enrichRecord(row);
      if (grid[row.line] && grid[row.line][row.shift]) {
        grid[row.line][row.shift].slots.push(enriched);
      }
    }

    // 各ライン×直の合計を計算
    for (const line of layout.lines) {
      for (const shift of layout.shifts) {
        const slots = grid[line][shift].slots;
        if (slots.length > 0) {
          const totals = slots.reduce((acc, s) => ({
            kensa_num: acc.kensa_num + s.kensa_num,
            total_defects: acc.total_defects + s.total_defects,
            kbi_haki: acc.kbi_haki + s.kbi_haki,
            qrc_haki: acc.qrc_haki + s.qrc_haki,
            mokushi_haki: acc.mokushi_haki + s.mokushi_haki,
            kansei_num: acc.kansei_num + s.kansei_num,
            sairyu_num: acc.sairyu_num + s.sairyu_num,
            unknown_count: acc.unknown_count + s.unknown_count,
          }), {
            kensa_num: 0, total_defects: 0, kbi_haki: 0,
            qrc_haki: 0, mokushi_haki: 0, kansei_num: 0,
            sairyu_num: 0, unknown_count: 0,
          });

          const rate = totals.kensa_num > 0
            ? (totals.total_defects / totals.kensa_num * 100).toFixed(2) + '%'
            : '-';
          totals.defect_rate_display = rate;
          grid[line][shift].totals = totals;
        }
      }
    }

    res.json({ success: true, date, data: grid });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/reports/range?from=YYYY-MM-DD&to=YYYY-MM-DD
 */
function range(req, res, next) {
  try {
    const db = getDb();
    const { from, to } = req.query;

    if (!from || !to) {
      return res.status(400).json({ success: false, message: '開始日(from)と終了日(to)を指定してください。' });
    }

    const rows = db.prepare(
      'SELECT * FROM productions WHERE production_date BETWEEN ? AND ? ORDER BY production_date, line, shift, slot'
    ).all(from, to);

    // 日付ごとに集計
    const byDate = {};
    for (const row of rows) {
      const e = enrichRecord(row);
      if (!byDate[row.production_date]) byDate[row.production_date] = [];
      byDate[row.production_date].push(e);
    }

    res.json({ success: true, from, to, data: byDate });
  } catch (err) {
    next(err);
  }
}

module.exports = { daily, range };
