const { getDb } = require('../db/index');
const { applyNightShiftCorrection } = require('../services/dateCorrection');
const { enrichRecord } = require('../services/calculator');
const { messages } = require('../utils/japaneseErrors');

const insertStmt = (db) => db.prepare(`
  INSERT INTO productions
    (production_date, raw_date, submitted_at, line, shift, slot,
     product_name, kaiten_num, rare_haki, kensa_num,
     kbi_haki, qrc_haki, mokushi_haki, kansei_num, sairyu_num)
  VALUES
    (@production_date, @raw_date, @submitted_at, @line, @shift, @slot,
     @product_name, @kaiten_num, @rare_haki, @kensa_num,
     @kbi_haki, @qrc_haki, @mokushi_haki, @kansei_num, @sairyu_num)
`);

/**
 * POST /api/submissions
 * Body: { production_date, line, shift, products: [{slot, product_name, ...}] }
 */
function create(req, res, next) {
  try {
    const db = getDb();
    const { production_date, line, shift, products } = req.body;
    const now = new Date();
    const submittedAt = now.toISOString();

    const { correctedDate } = applyNightShiftCorrection(shift, production_date, now);

    const insert = insertStmt(db);
    const insertMany = db.transaction((rows) => rows.map(row => {
      const info = insert.run(row);
      return info.lastInsertRowid;
    }));

    const rows = products.map((p, i) => ({
      production_date: correctedDate,
      raw_date: production_date,
      submitted_at: submittedAt,
      line,
      shift,
      slot: p.slot || (i + 1),
      product_name: p.product_name || '',
      kaiten_num: Number(p.kaiten_num) || 0,
      rare_haki: Number(p.rare_haki) || 0,
      kensa_num: Number(p.kensa_num) || 0,
      kbi_haki: Number(p.kbi_haki) || 0,
      qrc_haki: Number(p.qrc_haki) || 0,
      mokushi_haki: Number(p.mokushi_haki) || 0,
      kansei_num: Number(p.kansei_num) || 0,
      sairyu_num: Number(p.sairyu_num) || 0,
    }));

    const ids = insertMany(rows);

    const saved = ids.map(id =>
      enrichRecord(db.prepare('SELECT * FROM productions WHERE id = ?').get(id))
    );

    res.status(201).json({
      success: true,
      message: messages.success.submitted,
      data: saved,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/submissions?date=YYYY-MM-DD
 */
function list(req, res, next) {
  try {
    const db = getDb();
    const { date } = req.query;

    let rows;
    if (date) {
      rows = db.prepare(
        'SELECT * FROM productions WHERE production_date = ? ORDER BY line, shift, slot'
      ).all(date);
    } else {
      rows = db.prepare(
        'SELECT * FROM productions ORDER BY production_date DESC, line, shift, slot LIMIT 200'
      ).all();
    }

    res.json({ success: true, data: rows.map(enrichRecord) });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/submissions/:id
 */
function getOne(req, res, next) {
  try {
    const db = getDb();
    const row = db.prepare('SELECT * FROM productions WHERE id = ?').get(req.params.id);
    if (!row) {
      return res.status(404).json({ success: false, message: messages.error.notFound });
    }
    res.json({ success: true, data: enrichRecord(row) });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/submissions/:id
 */
function update(req, res, next) {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM productions WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: messages.error.notFound });
    }

    const p = req.body;
    db.prepare(`
      UPDATE productions SET
        product_name = @product_name,
        kaiten_num = @kaiten_num, rare_haki = @rare_haki,
        kensa_num = @kensa_num, kbi_haki = @kbi_haki,
        qrc_haki = @qrc_haki, mokushi_haki = @mokushi_haki,
        kansei_num = @kansei_num, sairyu_num = @sairyu_num
      WHERE id = @id
    `).run({
      id: req.params.id,
      product_name: p.product_name ?? existing.product_name,
      kaiten_num: Number(p.kaiten_num ?? existing.kaiten_num),
      rare_haki: Number(p.rare_haki ?? existing.rare_haki),
      kensa_num: Number(p.kensa_num ?? existing.kensa_num),
      kbi_haki: Number(p.kbi_haki ?? existing.kbi_haki),
      qrc_haki: Number(p.qrc_haki ?? existing.qrc_haki),
      mokushi_haki: Number(p.mokushi_haki ?? existing.mokushi_haki),
      kansei_num: Number(p.kansei_num ?? existing.kansei_num),
      sairyu_num: Number(p.sairyu_num ?? existing.sairyu_num),
    });

    const updated = db.prepare('SELECT * FROM productions WHERE id = ?').get(req.params.id);
    res.json({ success: true, message: messages.success.updated, data: enrichRecord(updated) });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/submissions/:id
 */
function remove(req, res, next) {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM productions WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: messages.error.notFound });
    }
    db.prepare('DELETE FROM productions WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: messages.success.deleted });
  } catch (err) {
    next(err);
  }
}

module.exports = { create, list, getOne, update, remove };
