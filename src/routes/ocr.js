const express = require('express');
const router = express.Router();
const multer = require('multer');
const { ocr, ocrHandwritten } = require('../controllers/ocrController');

// メモリストレージ: ディスクに保存せずバッファで処理
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

router.post('/', upload.single('image'), ocr);
router.post('/handwritten', upload.single('image'), ocrHandwritten);

module.exports = router;
