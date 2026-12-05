const asyncHandler = require('express-async-handler');
const { validationResult } = require('express-validator');
const Account = require('../models/Account');

function sendValidationError(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({ success: false, message: errors.array()[0].msg });
  return true;
}

// @desc    display customer and supplier balances
// @route   GET /api/accounts/balances
// @access  private
exports.listBalances = asyncHandler(async (req, res, next) => {
  if (sendValidationError(req, res)) return;
  const type = req.query.type === 'supplier' ? 'supplier' : 'customer';
  const data = await Account.listBalances(type);
  return res.status(200).json({ success: true, data });
});

// @desc    display payments for one account
// @route   GET /api/accounts/payments/:type/:id
// @access  private
exports.listPayments = asyncHandler(async (req, res, next) => {
  if (sendValidationError(req, res)) return;
  const data = await Account.listPayments(req.params.type, Number(req.params.id));
  return res.status(200).json({ success: true, data });
});

// @desc    record a partial account payment
// @route   POST /api/accounts/payments
// @access  private
exports.recordPayment = asyncHandler(async (req, res, next) => {
  if (sendValidationError(req, res)) return;
  const input = req.body;
  const balance = await Account.recordPayment({
    type: input.party_type,
    id: Number(input.party_id),
    amount: Number(input.amount),
    method: input.payment_method || 'cash',
    notes: String(input.notes || '').trim(),
    userId: req.session.user.id
  });
  return res.status(201).json({ success: true, message: 'تم تسجيل السداد', balance });
});

// @desc    render the customer and supplier account page
// @route   GET /accounts
// @access  private
exports.renderAccountsPage = asyncHandler(async (req, res, next) => {
  const type = req.query.type === 'supplier' ? 'supplier' : 'customer';
  const [customerAccounts, supplierAccounts] = await Promise.all([
    Account.listBalances('customer'),
    Account.listBalances('supplier')
  ]);
  return res.status(200).render('accounts', {
    user: req.session.user,
    type,
    customerAccounts,
    supplierAccounts
  });
});
