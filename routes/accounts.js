const express = require('express');
const { requireAuth } = require('../middleware/auth');
const controller=require('../controllers/accountsController');
const { accountTypeQueryRules, accountPaymentPathRules, accountPaymentRules } = require('../middleware/validators/account.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

const router = express.Router();

router.get('/balances',requireAuth,accountTypeQueryRules,handleValidationErrors(),controller.listBalances);

router.get('/payments/:type/:id',requireAuth,accountPaymentPathRules,handleValidationErrors(),controller.listPayments);

router.post('/payments',requireAuth,accountPaymentRules,handleValidationErrors(),controller.recordPayment);

module.exports = router;
