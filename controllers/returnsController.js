const asyncHandler = require('express-async-handler');
const Invoice = require('../models/Invoice');
const { validationResult } = require('express-validator');

function validationFailed(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({ success: false, message: errors.array()[0].msg });
  return true;
}
// @desc    show an invoice and its returnable quantities
// @route   GET /api/returns/invoice/:id
// @access  private
exports.invoiceItems = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const data = await Invoice.returnSource(Number(req.params.id));
  if (!data) return res.status(404).json({ success: false, message: 'الفاتورة غير موجودة' });
  return res.json({ success: true, data });
});

// @desc    verify the configured return PIN
// @route   POST /api/returns/verify-pin
// @access  private
exports.verifyPin = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const valid = await Invoice.verifyReturnPin(req.body.pin);
  return res.json(valid ? { success: true } : { success: false, message: 'الرقم السري غير صحيح' });
});

// @desc    register a sales return
// @route   POST /api/returns
// @access  private
exports.create = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  try {
    const result = await Invoice.createReturn({ originalInvoiceId: Number(req.body.original_invoice_id), items: req.body.items, addItems: req.body.add_items, reason: req.body.reason, pin: req.body.pin, userId: req.session.user.id });
    const parts = [`تم تسجيل المرتجع — الإجمالي: ${result.total_refund.toFixed(2)}`];
    if (Number(result.total_added) > 0) parts.push(`وأُضيفت أصناف بقيمة ${Number(result.total_added).toFixed(2)}`);
    return res.status(201).json({ success: true, ...result, message: parts.join(' ') });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    throw error;
  }
});

// @desc    list sales returns by date
// @route   GET /api/returns
// @access  private
exports.list = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  return res.json({ success: true, data: await Invoice.listReturns({ from: req.query.from, to: req.query.to }) });
});

// @desc    show sales return details
// @route   GET /api/returns/:id
// @access  private
exports.details = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const record = await Invoice.findReturn(Number(req.params.id));
  if (!record) return res.status(404).json({ success: false, message: 'المرتجع غير موجود' });
  return res.json({ success: true, data: record });
});
