const messages = require('../../config/messages.json');

/**
 * フィールド名を日本語で返す
 */
const fieldLabels = {
  production_date: '生産年月日',
  line: 'ライン',
  shift: '直',
  slot: 'スロット',
  product_name: '製品名',
  kaiten_num: '回転数',
  rare_haki: 'ラレ破棄',
  kensa_num: '検査数',
  kbi_haki: 'KBI破棄',
  qrc_haki: 'QRC破棄',
  mokushi_haki: '目視破棄',
  kansei_num: '完成数',
  sairyu_num: '再流数',
};

/**
 * バリデーションエラーを現場向けメッセージに変換
 * @param {string} errorKey - messages.json の error.validation キー
 * @param {string} [field] - フィールド名
 * @returns {string}
 */
function validationMessage(errorKey, field) {
  let msg = messages.error.validation[errorKey] || messages.error.serverError;
  if (field) {
    const label = fieldLabels[field] || field;
    msg = msg.replace('{{field}}', label);
  }
  return msg;
}

module.exports = { validationMessage, fieldLabels, messages };
