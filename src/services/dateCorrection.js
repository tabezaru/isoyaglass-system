const layout = require('../../config/layout.json');

/**
 * 3直（深夜勤）の日付補正
 * 条件: shift === "3直" かつ 送信時刻が 00:00:00〜05:59:59
 * 処理: production_date から1日減算
 *
 * @param {string} shift - 直区分 ("1直"/"2直"/"3直")
 * @param {string} productionDate - 生産年月日 "YYYY-MM-DD"
 * @param {Date} [submittedAt] - 送信日時 (省略時は現在時刻)
 * @returns {{ correctedDate: string, wasCorrected: boolean }}
 */
function applyNightShiftCorrection(shift, productionDate, submittedAt = new Date()) {
  const hour = submittedAt.getHours();
  const isNightShift = shift === layout.nightShiftName;
  const isEarlyMorning = hour >= layout.nightShiftHourStart && hour <= layout.nightShiftHourEnd;

  if (!isNightShift || !isEarlyMorning) {
    return { correctedDate: productionDate, wasCorrected: false };
  }

  // タイムゾーンに依存しない日付計算
  const [year, month, day] = productionDate.split('-').map(Number);
  const date = new Date(year, month - 1, day - 1); // 月はゼロ始まり
  const corrected = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

  return { correctedDate: corrected, wasCorrected: true };
}

module.exports = { applyNightShiftCorrection };
