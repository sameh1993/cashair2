const express = require('express');
const { requireAuth } = require('../middleware/auth');
const controller = require('../controllers/invoicesController');
const { invoiceIdRules, invoiceItemsRules, invoiceListRules } = require('../middleware/validators/invoice.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

const router = express.Router();
router.post('/', requireAuth, invoiceItemsRules, handleValidationErrors(), controller.create);
router.put('/:id', requireAuth, invoiceIdRules, invoiceItemsRules, handleValidationErrors(), controller.update);
router.delete('/:id', requireAuth, invoiceIdRules, handleValidationErrors(), controller.remove);
router.get('/stats/today', requireAuth, controller.todayStats);
router.get('/', requireAuth, invoiceListRules, handleValidationErrors(), controller.list);
router.get('/:id', requireAuth, invoiceIdRules, handleValidationErrors(), controller.details);
module.exports = router;
