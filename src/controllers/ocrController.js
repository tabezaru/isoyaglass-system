const { extractFromImage, extractHandwrittenTable } = require('../services/ocrService');
const { messages } = require('../utils/japaneseErrors');

const ALLOWED_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * POST /api/ocr
 * 再検査報告書（良品数・不良数）
 */
async function ocr(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: messages.error.ocr.noImage });
    }
    const { mimetype, buffer, originalname } = req.file;
    if (!ALLOWED_MIMETYPES.includes(mimetype)) {
      return res.status(400).json({ success: false, message: messages.error.ocr.invalidFormat });
    }
    const result = await extractFromImage(buffer, mimetype, originalname);
    res.json({ success: true, message: messages.success.ocrComplete, data: result });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/ocr/handwritten
 * 手書き表（添付①）の目視破棄数抽出＋計算ミス検知
 */
async function ocrHandwritten(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: messages.error.ocr.noImage });
    }
    const { mimetype, buffer, originalname } = req.file;
    if (!ALLOWED_MIMETYPES.includes(mimetype)) {
      return res.status(400).json({ success: false, message: messages.error.ocr.invalidFormat });
    }
    const result = await extractHandwrittenTable(buffer, mimetype, originalname);
    res.json({ success: true, message: messages.success.ocrComplete, data: result });
  } catch (err) {
    // OCRのAPI呼び出し失敗は現場向けメッセージで返す（サーバーエラー扱いにしない）
    console.error('[OCR Controller Error]', err.message);
    res.status(503).json({ success: false, message: messages.error.ocr.apiError });
  }
}

module.exports = { ocr, ocrHandwritten };
