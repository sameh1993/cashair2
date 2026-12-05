const asyncHandler = require('express-async-handler');
const { validationResult } = require('express-validator');
const Customer = require('../models/Customer');

function sendValidationError(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({ success: false, message: errors.array()[0].msg });
  return true;
}

// @desc    list customers with optional filters
// @route   GET /api/customers
// @access  private
exports.list = asyncHandler(async (req, res, next) => {
  if (sendValidationError(req, res)) return;
  const data = await Customer.findAll(req.query);
  return res.status(200).json({ success: true, data });
});

// @desc    show a customer and account activity
// @route   GET /api/customers/:id
// @access  private
exports.details = asyncHandler(async (req, res, next) => {
  if (sendValidationError(req, res)) return;
  const customer = await Customer.findById(req.params.id);
  if (!customer) return res.status(404).json({ success: false, message: 'العميل غير موجود' });
  const [invoices, outstanding] = await Promise.all([
    Customer.getRecentInvoices(req.params.id),
    Customer.getOutstanding(req.params.id)
  ]);
  return res.status(200).json({ success: true, data: { ...customer, invoices, outstanding } });
});

// @desc    create a customer
// @route   POST /api/customers
// @access  private
exports.create = asyncHandler(async (req, res, next) => {
  if (sendValidationError(req, res)) return;
  const id = await Customer.create({ ...req.body, name: req.body.name.trim() });
  return res.status(201).json({ success: true, id, message: 'تم إضافة العميل' });
});

// @desc    update a customer
// @route   PUT /api/customers/:id
// @access  private
exports.update = asyncHandler(async (req, res, next) => {
  if (sendValidationError(req, res)) return;
  if (Number(req.params.id) === 1) return res.status(403).json({ success: false, message: 'لا يمكن تعديل العميل النقدي' });
  await Customer.update(req.params.id, req.body);
  return res.status(200).json({ success: true, message: 'تم التحديث' });
});

// @desc    delete a customer
// @route   DELETE /api/customers/:id
// @access  private
exports.remove = asyncHandler(async (req, res, next) => {
  if (sendValidationError(req, res)) return;
  if (Number(req.params.id) === 1) return res.status(403).json({ success: false, message: 'لا يمكن حذف العميل النقدي' });
  await Customer.delete(req.params.id);
  return res.status(200).json({ success: true, message: 'تم الحذف' });
});

// @desc    render the customer list and summary
// @route   GET /customers
// @access  private
exports.renderCustomersPage = asyncHandler(async (req, res, next) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const type = ['cash', 'credit'].includes(req.query.type) ? req.query.type : '';
  const customers = await Customer.findAllWithBalances({ q, type });
  const stats = {
    total: customers.length,
    credit: customers.filter(customer => customer.customer_type === 'credit').length,
    cash: customers.filter(customer => customer.customer_type === 'cash' && Number(customer.id) > 1).length,
    outstanding: Math.round((customers.reduce((sum, customer) => sum + Number(customer.outstanding || 0), 0) + Number.EPSILON) * 100) / 100
  };
  return res.status(200).render('customers', { user: req.session.user, customers, stats, filters: { q, type } });
});
