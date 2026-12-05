const express = require('express');
const { requireAuth } = require('../middleware/auth');
const controller = require('../controllers/reportsController');
const { reportDateRules, productReportRules, expenseRules, expenseIdRules } = require('../middleware/validators/report.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

const router = express.Router();
router.get('/profit-loss', requireAuth, reportDateRules, handleValidationErrors(), controller.profitLoss);
router.get('/products', requireAuth, productReportRules, handleValidationErrors(), controller.products);
router.get('/expenses', requireAuth, reportDateRules, handleValidationErrors(), controller.expenses);
router.post('/expenses', requireAuth, expenseRules, handleValidationErrors(), controller.addExpense);
router.delete('/expenses/:id', requireAuth, expenseIdRules, handleValidationErrors(), controller.deleteExpense);
module.exports = router;
