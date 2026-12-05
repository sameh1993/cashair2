const express = require('express');
const { requireAuth } = require('../middleware/auth');
const controller = require('../controllers/returnsController');
const { returnInvoiceIdRules, returnPinRules, createReturnRules, returnDateRules, returnIdRules } = require('../middleware/validators/return.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

const router = express.Router();
router.get('/invoice/:id', requireAuth, returnInvoiceIdRules, handleValidationErrors(), controller.invoiceItems);
router.post('/verify-pin', requireAuth, returnPinRules, handleValidationErrors(), controller.verifyPin);
router.post('/', requireAuth, createReturnRules, handleValidationErrors(), controller.create);
router.get('/', requireAuth, returnDateRules, handleValidationErrors(), controller.list);
router.get('/:id', requireAuth, returnIdRules, handleValidationErrors(), controller.details);
module.exports = router;
