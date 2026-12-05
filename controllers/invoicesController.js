const asyncHandler = require('express-async-handler');
const Invoice = require('../models/Invoice');
const { validationResult } = require('express-validator');

function validationFailed(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({ success: false, message: errors.array()[0].msg });
  return true;
}
function isAdmin(req) { return req.session?.user?.role === 'admin'; }
function invoicePayload(body = {}) {
  if (!Array.isArray(body.items) || !body.items.length) return { error: 'لا توجد منتجات في الفاتورة' };
  const items = [];
  for (const raw of body.items) {
    const quantity = Number(raw.quantity), unit_price = Number(raw.unit_price);
    const product_name = String(raw.product_name || '').trim();
    const product_id = raw.product_id ? Number(raw.product_id) : null;
    if (!product_name) return { error: 'اسم المنتج مطلوب في كل بند' };
    if (!Number.isFinite(quantity) || quantity <= 0) return { error: 'كمية المنتج غير صالحة' };
    if (!Number.isFinite(unit_price) || unit_price < 0) return { error: 'سعر المنتج غير صالح' };
    if (product_id !== null && (!Number.isInteger(product_id) || product_id <= 0)) return { error: 'معرف المنتج غير صالح' };
    items.push({ product_id, product_name, barcode: String(raw.barcode || '').trim() || null, quantity, unit_price, subtotal: quantity * unit_price });
  }
  const orderType = body.order_type === 'delivery' ? 'delivery' : 'local';
  const discount = Math.max(0, Number(body.discount) || 0);
  const manufacturingCost = orderType === 'delivery' ? Number(body.manufacturing_cost || 0) : 0;
  const deliveryFee = orderType === 'delivery' ? Number(body.delivery_fee || 0) : 0;
  if (!Number.isFinite(manufacturingCost) || manufacturingCost < 0) return { error: 'تكلفة المصناعية غير صالحة' };
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) return { error: 'بدل المواصلات غير صالح' };
  const paymentMethod = String(body.payment_method || 'cash').trim().toLowerCase();
  if (!['cash', 'card', 'other'].includes(paymentMethod)) return { error: 'طريقة الدفع غير صالحة' };
  const total = items.reduce((sum, item) => sum + item.subtotal, 0) + manufacturingCost + deliveryFee;
  const netTotal = Math.max(0, total - discount);
  const paidAmount = body.paid_amount === undefined || body.paid_amount === null || body.paid_amount === '' ? netTotal : Number(body.paid_amount);
  if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > netTotal) return { error: 'المبلغ المدفوع غير صالح' };
  let customerId = null;
  if (body.customer_id !== undefined && body.customer_id !== null && body.customer_id !== '') {
    customerId = Number(body.customer_id);
    if (!Number.isInteger(customerId) || customerId <= 0) return { error: 'معرف العميل غير صالح' };
  }
  if (paidAmount < netTotal && orderType !== 'delivery' && (!customerId || customerId <= 1)) return { error: 'يجب اختيار عميل مسجل لتسجيل الرصيد المتبقي' };
  return { data: {
    items, discount, paymentMethod, notes: String(body.notes || '').trim(), total, netTotal, paidAmount,
    changeAmount: Math.max(0, paidAmount - netTotal), customerId,
    customerName: String(body.customer_name || '').trim() || null,
    customerPhone: String(body.customer_phone || '').trim() || null,
    customerAddress: String(body.customer_address || '').trim() || null,
    orderType, manufacturingCost, deliveryFee,
    deliveryStatus: orderType === 'delivery' ? 'new' : null
  } };
}
function modelError(error, res) {
  if (error.status) return res.status(error.status).json({ success: false, message: error.message });
  if (error.message?.startsWith('PRODUCT_NOT_FOUND:')) return res.status(400).json({ success: false, message: `المنتج غير متاح للبيع: ${error.message.split(':')[1]}` });
  if (error.message?.startsWith('INSUFFICIENT_STOCK:')) return res.status(400).json({ success: false, message: `الكمية غير متوفرة: ${error.message.split(':')[1]}` });
  if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'الباركود مسجل مسبقًا' });
  throw error;
}
function invoiceNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `INV-${date}-${Date.now().toString().slice(-6)}`;
}
// @desc    create a sales invoice
// @route   POST /api/invoices
// @access  private
exports.create = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const payload = invoicePayload(req.body);
  if (payload.error) return res.status(400).json({ success: false, message: payload.error });
  try {
    const invoice = await Invoice.create({ invoiceNumber: invoiceNumber(), data: payload.data, userId: req.session.user.id });
    return res.status(201).json({ success: true, invoice, message: 'تم حفظ الفاتورة بنجاح' });
  } catch (error) { return modelError(error, res); }
});

// @desc    update a sales invoice
// @route   PUT /api/invoices/:id
// @access  private
exports.update = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const payload = invoicePayload(req.body);
  if (payload.error) return res.status(400).json({ success: false, message: payload.error });
  const customerProvided = ['customer_id', 'customer_name', 'customer_phone', 'customer_address'].some(key => Object.prototype.hasOwnProperty.call(req.body, key));
  try {
    const data = await Invoice.update(Number(req.params.id), { invoiceNumber: '', data: payload.data, userId: req.session.user.id, admin: isAdmin(req), customerProvided });
    return res.json({ success: true, data, message: 'تم تحديث الفاتورة بنجاح' });
  } catch (error) { return modelError(error, res); }
});

// @desc    delete a sales invoice
// @route   DELETE /api/invoices/:id
// @access  private
exports.remove = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  try {
    const number = await Invoice.delete(Number(req.params.id), { userId: req.session.user.id, admin: isAdmin(req) });
    return res.json({ success: true, message: `تم حذف الفاتورة ${number} بنجاح` });
  } catch (error) { return modelError(error, res); }
});

// @desc    list invoices with pagination and filters
// @route   GET /api/invoices
// @access  private
exports.list = asyncHandler(async (req, res, next) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const whereParts = [], params = [];
  if (!isAdmin(req)) { whereParts.push('i.cashier_id = ?'); params.push(req.session.user.id); }
  if (req.query.from) { whereParts.push('DATE(i.created_at) >= ?'); params.push(req.query.from); }
  if (req.query.to) { whereParts.push('DATE(i.created_at) <= ?'); params.push(req.query.to); }
  if (req.query.search) { whereParts.push('i.invoice_number LIKE ?'); params.push(`%${req.query.search}%`); }
  const { rows, total } = await Invoice.findPage({ whereParts, params, limit, offset: (page - 1) * limit });
  return res.json({ success: true, data: rows, total, page, limit });
});

// @desc    show today's invoice statistics
// @route   GET /api/invoices/stats/today
// @access  private
exports.todayStats = asyncHandler(async (req, res, next) => res.json({ success: true, data: await Invoice.todayStats(isAdmin(req) ? null : req.session.user.id) }));

// @desc    show invoice details
// @route   GET /api/invoices/:id
// @access  private
exports.details = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const invoice = await Invoice.findDetail(Number(req.params.id), isAdmin(req) ? null : req.session.user.id);
  if (!invoice) return res.status(404).json({ success: false, message: 'الفاتورة غير موجودة' });
  return res.json({ success: true, data: invoice });
});
