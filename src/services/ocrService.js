const Anthropic = require('@anthropic-ai/sdk');
const { getDb } = require('../db/index');
const { messages } = require('../utils/japaneseErrors');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─────────────────────────────────────────
// Gemini 1.5 Flash による画像解析（GEMINI_API_KEY が設定されている場合に優先使用）
// ─────────────────────────────────────────
async function callGeminiVision(base64, mimeType, prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const body = {
    contents: [{
      parts: [
        { inline_data: { mime_type: mimeType, data: base64 } },
        { text: prompt },
      ],
    }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 1024 },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${errText}`);
  }

  const json = await res.json();
  return json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
}

/**
 * 再検査報告書（添付①）の手書き表から目視破棄数を抽出する
 * - 黄色枠のセルの合計値を抽出
 * - 手書き計算のミスを検知し、修正済み合計値を提示
 *
 * @param {Buffer} imageBuffer
 * @param {string} mimeType
 * @param {string} filename
 * @returns {Promise<{
 *   mokushi_haki: number|null,
 *   handwritten_total: number|null,
 *   corrected_total: number|null,
 *   has_calculation_error: boolean,
 *   error_detail: string|null,
 *   breakdown: number[]|null,
 *   confidence: string
 * }>}
 */
/**
 * ハイブリッド認識：ラベル付き数字と全数字を同時抽出
 * 返却: { numbers: [{value, field_guess, label_found, confidence}], overall_confidence }
 */
async function extractHandwrittenTable(imageBuffer, mimeType, filename = '') {
  const db = getDb();
  const base64 = imageBuffer.toString('base64');

  let rawResponse = null;
  let error = null;
  const result = { numbers: [], overall_confidence: 'low' };

  const prompt = `磯矢硝子工業の製造現場の集計表です。汚れた手書き表やカウンターの数字でも、多少のカスレや斜めの構図でも、数字を優先的に正確に読み取ってください。

以下の2ステップで解析し、JSONのみで返してください（他の文字は一切含めないこと）：

【ステップ1 ラベル認識】「完成」「検査」「QRC」「KBI」「レアー」「再流」「目視」などのラベルと、その横・下の数字をセットで抽出する。
【ステップ2 全数字抽出】ラベルが見当たらない数字もすべてリストアップする。

フィールド名の対応:
kensa_num = 検査数
rare_haki = レアー破棄
kbi_haki = KBI破棄
qrc_haki = QRC破棄
mokushi_haki = 目視破棄（手書き）
kansei_num = 完成数
sairyu_num = 再流数

{
  "numbers": [
    {
      "value": <数値（整数）>,
      "field_guess": <最も近いフィールド名（上記のいずれか）、不明はnull>,
      "label_found": <近くにあったラベル文字、なければnull>,
      "confidence": <"high"または"medium"または"low">
    }
  ],
  "overall_confidence": <"high"または"low">
}`;

  try {
    let text;
    const geminiKey = process.env.GEMINI_API_KEY;
    const hasRealGeminiKey = geminiKey && !geminiKey.startsWith('your_');
    const hasRealAnthropicKey = process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.startsWith('your_');

    if (!hasRealGeminiKey && !hasRealAnthropicKey) {
      throw new Error('APIキーが設定されていません。.env を確認してください。');
    }

    if (hasRealGeminiKey) {
      text = await callGeminiVision(base64, mimeType, prompt);
      rawResponse = text;
    } else if (hasRealAnthropicKey) {
      const response = await client.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1024,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mimeType, data: base64 } },
            { type: 'text', text: prompt },
          ],
        }],
      });
      rawResponse = JSON.stringify(response);
      text = response.content[0].text.trim();
    }

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      result.numbers = Array.isArray(parsed.numbers) ? parsed.numbers : [];
      result.overall_confidence = parsed.overall_confidence ?? 'low';
    }
  } catch (err) {
    error = err.message;
    console.error('[OCR Error]', err.message);
  }

  // ログ用にkensa_numと合計破棄を推定
  const logKensa = result.numbers.find(n => n.field_guess === 'kensa_num')?.value ?? null;
  const logDefect = result.numbers
    .filter(n => ['kbi_haki', 'qrc_haki', 'rare_haki'].includes(n.field_guess))
    .reduce((s, n) => s + (n.value || 0), 0);

  db.prepare(`
    INSERT INTO ocr_logs (image_filename, raw_response, good_count, defect_count, confidence, error)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(filename, rawResponse, logKensa, logDefect, result.overall_confidence, error);

  if (error) {
    throw new Error(messages.error.ocr.apiError);
  }

  return result;
}

/**
 * 再検査報告書（良品数・不良数抽出）— 後方互換
 */
async function extractFromImage(imageBuffer, mimeType, filename = '') {
  const db = getDb();
  const base64 = imageBuffer.toString('base64');

  let rawResponse = null;
  let error = null;
  let good_count = null;
  let defect_count = null;
  let confidence = 'low';

  try {
    const response = await client.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 512,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mimeType, data: base64 },
            },
            {
              type: 'text',
              text: `この画像は再検査報告書です。
以下の情報をJSON形式で抽出してください。
{
  "good_count": <良品数（数値、不明の場合はnull）>,
  "defect_count": <不良数（数値、不明の場合はnull）>,
  "confidence": <"high"または"low"（明確に読み取れた場合はhigh）>
}
数値のみ返してください。JSON以外の文字は含めないでください。`,
            },
          ],
        },
      ],
    });

    rawResponse = JSON.stringify(response);
    const text = response.content[0].text.trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      good_count = parsed.good_count ?? null;
      defect_count = parsed.defect_count ?? null;
      confidence = parsed.confidence ?? 'low';
    }
  } catch (err) {
    error = err.message;
    console.error('[OCR Error]', err.message);
  }

  db.prepare(`
    INSERT INTO ocr_logs (image_filename, raw_response, good_count, defect_count, confidence, error)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(filename, rawResponse, good_count, defect_count, confidence, error);

  if (error) throw new Error(messages.error.ocr.apiError);

  return { good_count, defect_count, confidence };
}

module.exports = { extractFromImage, extractHandwrittenTable };
