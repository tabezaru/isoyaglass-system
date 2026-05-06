const { generatePdf } = require('../services/pdfService');
const { messages } = require('../utils/japaneseErrors');

/**
 * GET /api/pdf/daily?date=YYYY-MM-DD
 */
async function dailyPdf(req, res, next) {
  try {
    const { date } = req.query;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: '日付を YYYY-MM-DD 形式で指定してください。' });
    }

    const port = process.env.PORT || 3000;
    const previewUrl = `http://localhost:${port}/internal/pdf-preview?date=${date}`;

    const pdfBuffer = await generatePdf(previewUrl);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="report_${date}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error('[PDF Error]', err.message);
    next(Object.assign(err, { pdfError: true }));
  }
}

module.exports = { dailyPdf };
