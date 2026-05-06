const { messages } = require('../utils/japaneseErrors');

/**
 * グローバルエラーハンドラー
 * 技術的なエラーを現場向けメッセージに変換する
 */
function errorHandler(err, req, res, next) {
  console.error('[ERROR]', err.message, err.stack);

  // バリデーションエラー (自前で投げたもの)
  if (err.status === 400) {
    return res.status(400).json({ success: false, message: err.message });
  }

  // UNIQUE制約違反 (SQLite)
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || (err.message && err.message.includes('UNIQUE'))) {
    return res.status(409).json({
      success: false,
      message: messages.error.validation.duplicateSlot,
    });
  }

  // それ以外はすべて現場向けの一般エラー
  res.status(500).json({
    success: false,
    message: messages.error.serverError,
  });
}

module.exports = errorHandler;
