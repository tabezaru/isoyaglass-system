const puppeteer = require('puppeteer');
const path = require('path');
const { messages } = require('../utils/japaneseErrors');

/**
 * A4横レイアウトのPDFを生成して Bufferで返す
 * @param {string} url - Puppeteerが開くURL (e.g. http://localhost:3000/internal/pdf-preview?date=...)
 * @returns {Promise<Buffer>}
 */
async function generatePdf(url) {
  const chromiumPath = process.env.CHROMIUM_PATH || undefined;

  const browser = await puppeteer.launch({
    executablePath: chromiumPath,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    headless: true,
  });

  try {
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });

    const pdfBuffer = await page.pdf({
      format: 'A4',
      landscape: true,
      printBackground: true,
      margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' },
    });

    return pdfBuffer;
  } finally {
    await browser.close();
  }
}

module.exports = { generatePdf };
