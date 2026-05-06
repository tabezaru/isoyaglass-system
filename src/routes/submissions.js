const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/submissionController');
const validate = require('../middleware/validateSubmission');

router.post('/', validate, ctrl.create);
router.get('/', ctrl.list);
router.get('/:id', ctrl.getOne);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
