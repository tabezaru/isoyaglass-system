const express = require('express');
const router = express.Router();
const { dailyPdf } = require('../controllers/pdfController');

router.get('/daily', dailyPdf);

module.exports = router;
