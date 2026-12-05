const express = require('express');
const { requirePageSession } = require('../middleware/auth');
const statementsController = require('../controllers/statementsController');

const router = express.Router();

router.get(
  '/customers/:id/statement',
  requirePageSession,
  statementsController.renderCustomerStatementPage
);

router.get(
  '/suppliers/:id/statement',
  requirePageSession,
  statementsController.renderSupplierStatementPage
);

module.exports = router;
