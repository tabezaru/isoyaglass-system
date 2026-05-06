/**
 * 計算エンジン - スプレッドシート関数の代替
 */

/**
 * 合計破棄数
 * @param {number} kbiHaki
 * @param {number} qrcHaki
 * @param {number} mokushiHaki
 * @returns {number}
 */
function calcTotalDefects(kbiHaki, qrcHaki, mokushiHaki) {
  return (kbiHaki || 0) + (qrcHaki || 0) + (mokushiHaki || 0);
}

/**
 * 破棄率 (%)
 * kensa_num が 0 の場合は null を返す（表示側で "-" にする）
 * @param {number} totalDefects
 * @param {number} kensaNum
 * @returns {number|null}
 */
function calcDefectRate(totalDefects, kensaNum) {
  if (!kensaNum || kensaNum === 0) return null;
  return (totalDefects / kensaNum) * 100;
}

/**
 * 不明数
 * @param {number} kensaNum
 * @param {number} totalDefects
 * @param {number} kanseiNum
 * @returns {number}
 */
function calcUnknownCount(kensaNum, totalDefects, kanseiNum) {
  return (kensaNum || 0) - ((totalDefects || 0) + (kanseiNum || 0));
}

/**
 * 1レコード分の派生値をまとめて計算して返す
 * @param {object} record - productions テーブルの行
 * @returns {object} 元レコード + 派生フィールド
 */
function enrichRecord(record) {
  const totalDefects = calcTotalDefects(record.kbi_haki, record.qrc_haki, record.mokushi_haki);
  const defectRate = calcDefectRate(totalDefects, record.kensa_num);
  const unknownCount = calcUnknownCount(record.kensa_num, totalDefects, record.kansei_num);

  return {
    ...record,
    total_defects: totalDefects,
    defect_rate: defectRate !== null ? Math.round(defectRate * 100) / 100 : null,
    defect_rate_display: defectRate !== null ? defectRate.toFixed(2) + '%' : '-',
    unknown_count: unknownCount,
  };
}

module.exports = { calcTotalDefects, calcDefectRate, calcUnknownCount, enrichRecord };
