const layout = require('../../config/layout.json');
const { validationMessage } = require('../utils/japaneseErrors');

/**
 * 投入データのバリデーション
 * express-validator を使わず軽量な手動バリデーション
 */
function validateSubmission(req, res, next) {
  const { production_date, line, shift, products } = req.body;
  const errors = [];

  // 必須: 生産年月日
  if (!production_date || !/^\d{4}-\d{2}-\d{2}$/.test(production_date)) {
    errors.push(validationMessage('invalidDate', 'production_date'));
  }

  // 必須: ライン
  if (!line || !layout.lines.includes(line)) {
    errors.push(validationMessage('invalidLine', 'line'));
  }

  // 必須: 直
  if (!shift || !layout.shifts.includes(shift)) {
    errors.push(validationMessage('invalidShift', 'shift'));
  }

  // 製品データ (配列、最大2件)
  if (!Array.isArray(products) || products.length === 0) {
    errors.push('製品データが入力されていません。1件以上入力してください。');
  } else if (products.length > layout.maxSlotsPerShift) {
    errors.push(`便の数は${layout.maxSlotsPerShift}件までです。`);
  } else {
    products.forEach((p, i) => {
      const label = `スロット${i + 1}`;
      const numFields = ['kaiten_num', 'rare_haki', 'kensa_num', 'kbi_haki', 'qrc_haki', 'mokushi_haki', 'kansei_num', 'sairyu_num'];
      numFields.forEach(field => {
        const val = p[field];
        if (val !== undefined && val !== null && val !== '') {
          const n = Number(val);
          if (isNaN(n)) errors.push(`${label}: ${validationMessage('invalidNumber', field)}`);
          else if (n < 0) errors.push(`${label}: ${validationMessage('negativeNumber', field)}`);
        }
      });
    });
  }

  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: errors[0], errors });
  }

  next();
}

module.exports = validateSubmission;
