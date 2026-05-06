const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/reportController');

router.get('/daily', ctrl.daily);
router.get('/range', ctrl.range);

module.exports = router;
