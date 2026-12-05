const asyncHandler = require('express-async-handler');
const Delivery = require('../models/Delivery');

const PAYMENT_METHODS = ['cash', 'card', 'other'];
const STATUSES = ['preparing', 'delivered', 'settled'];

function deliveryNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `DEL-${date}-${Date.now().toString().slice(-6)}`;
}

function orderId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function buildOrder(body = {}) {
  if (!Array.isArray(body.items) || !body.items.length) return { error: 'أضف صنفًا واحدًا على الأقل للطلب' };

  const items = [];
  for (const raw of body.items) {
    const productId = Number(raw.product_id);
    const quantity = Number(raw.quantity);
    const unitPrice = Number(raw.unit_price);
    const productName = String(raw.product_name || '').trim();

    if (!Number.isInteger(productId) || productId <= 0) return { error: 'صنف غير صالح في الطلب' };
    if (!productName) return { error: 'اسم الصنف مطلوب' };
    if (!Number.isFinite(quantity) || quantity <= 0) return { error: `كمية غير صالحة للصنف ${productName}` };
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return { error: `سعر غير صالح للصنف ${productName}` };

    items.push({
      product_id: productId,
      product_name: productName,
      quantity,
      unit_price: unitPrice,
      subtotal: quantity * unitPrice
    });
  }

  const manufacturingCost = Number(body.manufacturing_cost || 0);
  const deliveryFee = Number(body.delivery_fee || 0);
  const discount = Number(body.discount || 0);
  const paidAmount = Number(body.paid_amount || 0);

  if (!Number.isFinite(manufacturingCost) || manufacturingCost < 0) return { error: 'تكلفة المصناعية غير صالحة' };
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) return { error: 'بدل المواصلات غير صالح' };
  if (!Number.isFinite(discount) || discount < 0) return { error: 'الخصم غير صالح' };
  if (!Number.isFinite(paidAmount) || paidAmount < 0) return { error: 'الدفعة الأولى غير صالحة' };

  const customerName = String(body.customer_name || '').trim();
  if (!customerName) return { error: 'اسم العميل مطلوب' };

  let customerId = null;
  if (body.customer_id !== undefined && body.customer_id !== null && body.customer_id !== '') {
    customerId = Number(body.customer_id);
    if (!Number.isInteger(customerId) || customerId <= 1) return { error: 'العميل المحدد غير صالح' };
  }

  const paymentMethod = String(body.payment_method || 'cash').trim().toLowerCase();
  if (!PAYMENT_METHODS.includes(paymentMethod)) return { error: 'طريقة الدفع غير صالحة' };

  const itemsTotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const total = itemsTotal + manufacturingCost + deliveryFee;
  const netTotal = Math.max(0, total - discount);
  if (paidAmount > netTotal + 0.005) return { error: 'الدفعة الأولى أكبر من إجمالي الطلب' };

  return {
    data: {
      items,
      manufacturingCost,
      deliveryFee,
      discount,
      paidAmount,
      paymentMethod,
      customerId,
      customerName,
      customerPhone: String(body.customer_phone || '').trim(),
      customerAddress: String(body.customer_address || '').trim(),
      notes: String(body.notes || '').trim()
    }
  };
}

function modelError(error, res) {
  if (error.status) return res.status(error.status).json({ success: false, message: error.message });
  if (error.message?.startsWith('PRODUCT_NOT_FOUND:')) {
    return res.status(400).json({ success: false, message: `الصنف غير متاح: ${error.message.split(':')[1]}` });
  }
  if (error.message?.startsWith('INSUFFICIENT_STOCK:')) {
    return res.status(400).json({ success: false, message: `الكمية غير متوفرة: ${error.message.split(':')[1]}` });
  }
  throw error;
}

function buildItems(rawItems = []) {
  if (!Array.isArray(rawItems) || !rawItems.length) return { error: 'أضف صنفًا واحدًا على الأقل' };

  const items = [];
  for (const raw of rawItems) {
    const productId = Number(raw.product_id);
    const quantity = Number(raw.quantity);
    const unitPrice = Number(raw.unit_price);
    const productName = String(raw.product_name || '').trim();

    if (!Number.isInteger(productId) || productId <= 0) return { error: 'صنف غير صالح في الطلب' };
    if (!Number.isFinite(quantity) || quantity <= 0) return { error: `كمية غير صالحة للصنف ${productName || productId}` };
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return { error: `سعر غير صالح للصنف ${productName || productId}` };

    items.push({ product_id: productId, product_name: productName, quantity, unit_price: unitPrice });
  }

  return { items };
}

// @desc    render the delivery orders page
// @route   GET /delivery
// @access  private
exports.renderDeliveryPage = asyncHandler(async (req, res, next) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '') ? req.query.from : '';
  const to = /^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '') ? req.query.to : '';

  const [orders, stats, products, customers] = await Promise.all([
    Delivery.list({ status, q, from, to }),
    Delivery.stats(),
    Delivery.productCatalog(),
    Delivery.customerCatalog()
  ]);

  return res.status(200).render('delivery', {
    user: req.session.user,
    page: 'delivery',
    orders,
    stats,
    products,
    customers,
    filters: { status, q, from, to }
  });
});

// @desc    create a delivery order
// @route   POST /api/delivery
// @access  private
exports.create = asyncHandler(async (req, res, next) => {
  const payload = buildOrder(req.body);
  if (payload.error) return res.status(400).json({ success: false, message: payload.error });

  try {
    const order = await Delivery.create({
      invoiceNumber: deliveryNumber(),
      userId: req.session.user.id,
      ...payload.data
    });
    return res.status(201).json({ success: true, message: 'تم إنشاء طلب الدليفرى', data: order });
  } catch (error) {
    return modelError(error, res);
  }
});

// @desc    show a delivery order with its items and payments
// @route   GET /api/delivery/:id
// @access  private
exports.details = asyncHandler(async (req, res, next) => {
  const id = orderId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'رقم الطلب غير صالح' });
  const order = await Delivery.findDetail(id);
  if (!order) return res.status(404).json({ success: false, message: 'طلب الدليفرى غير موجود' });
  return res.json({ success: true, data: order });
});

// @desc    add items to an existing delivery order
// @route   POST /api/delivery/:id/items
// @access  private
exports.addItems = asyncHandler(async (req, res, next) => {
  const id = orderId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'رقم الطلب غير صالح' });

  const parsed = buildItems(req.body.items);
  if (parsed.error) return res.status(400).json({ success: false, message: parsed.error });

  try {
    const order = await Delivery.addItems({
      id,
      items: parsed.items,
      userId: req.session.user.id
    });
    return res.json({ success: true, message: 'تمت إضافة الأصناف إلى الطلب', data: order });
  } catch (error) {
    return modelError(error, res);
  }
});

// @desc    return items from a delivery order
// @route   POST /api/delivery/:id/returns
// @access  private
exports.returnItems = asyncHandler(async (req, res, next) => {
  const id = orderId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'رقم الطلب غير صالح' });

  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
  const items = [];
  for (const raw of rawItems) {
    const productId = Number(raw.product_id);
    const quantity = Number(raw.quantity);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ success: false, message: 'صنف غير صالح في المرتجع' });
    }
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    items.push({ product_id: productId, quantity });
  }
  if (!items.length) {
    return res.status(400).json({ success: false, message: 'حدد كمية مرتجع لصنف واحد على الأقل' });
  }

  try {
    const result = await Delivery.returnItems({
      id,
      items,
      reason: String(req.body.reason || '').trim(),
      pin: req.body.pin,
      userId: req.session.user.id
    });
    return res.json({
      success: true,
      message: `تم تسجيل المرتجع — إجمالي ${result.total_refund.toFixed(2)} ج.م`,
      data: result
    });
  } catch (error) {
    return modelError(error, res);
  }
});

// @desc    collect the remaining amount of a delivery order
// @route   POST /api/delivery/:id/payments
// @access  private
exports.collectPayment = asyncHandler(async (req, res, next) => {
  const id = orderId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'رقم الطلب غير صالح' });

  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: 'المبلغ المحصل غير صالح' });
  }

  const method = String(req.body.payment_method || 'cash').trim().toLowerCase();
  if (!PAYMENT_METHODS.includes(method)) {
    return res.status(400).json({ success: false, message: 'طريقة الدفع غير صالحة' });
  }

  try {
    const result = await Delivery.collectPayment({
      id,
      amount,
      method,
      notes: String(req.body.notes || '').trim(),
      userId: req.session.user.id,
      markDelivered: req.body.mark_delivered !== false
    });
    return res.json({
      success: true,
      message: result.status === 'settled'
        ? 'تم سداد آخر دفعة وتسوية الطلب وإغلاقه'
        : 'تم تسجيل الدفعة',
      data: result
    });
  } catch (error) {
    return modelError(error, res);
  }
});

// @desc    update the delivery order status
// @route   PATCH /api/delivery/:id/status
// @access  private
exports.updateStatus = asyncHandler(async (req, res, next) => {
  const id = orderId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'رقم الطلب غير صالح' });

  try {
    const result = await Delivery.updateStatus({ id, status: String(req.body.status || '') });
    return res.json({
      success: true,
      message: result.status === 'settled'
        ? 'تم تسليم الطلب وتسويته وإغلاقه لاكتمال السداد'
        : 'تم تحديث حالة الطلب',
      data: result
    });
  } catch (error) {
    return modelError(error, res);
  }
});

// @desc    delete (cancel) a delivery order and reverse its stock
// @route   DELETE /api/delivery/:id
// @access  private
exports.remove = asyncHandler(async (req, res, next) => {
  const id = orderId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'رقم الطلب غير صالح' });

  try {
    const invoiceNumber = await Delivery.remove({
      id,
      userId: req.session.user.id,
      admin: req.session.user.role === 'admin'
    });
    return res.json({ success: true, message: `تم إلغاء الطلب ${invoiceNumber}` });
  } catch (error) {
    return modelError(error, res);
  }
});
