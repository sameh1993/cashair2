const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');
const Setting = require('../models/Setting');
const Inventory = require('../models/Inventory');
const { validationResult } = require('express-validator');

function validationFailed(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({ success: false, message: errors.array()[0].msg });
  return true;
}

function normalizeProductPayload(body = {}) {
  const name = String(body.name || '').trim();
  const price = Number(body.price);
  const stock = Inventory.roundQty(body.stock ?? body.quantity ?? 0);
  const cost_price = Number(body.cost_price ?? 0);
  const min_quantity = Number(body.min_quantity ?? 5);
  if (!name) return { error: 'اسم المنتج مطلوب' };
  if (!Number.isFinite(price) || price < 0) return { error: 'السعر غير صالح' };
  if (!Number.isFinite(stock) || stock < 0) return { error: 'المخزون غير صالح' };
  if (!Number.isFinite(cost_price) || cost_price < 0) return { error: 'سعر التكلفة غير صالح' };
  if (!Number.isFinite(min_quantity) || min_quantity < 0) return { error: 'الحد الأدنى للتنبيه غير صالح' };
  return { data: {
    name, barcode: String(body.barcode || '').trim() || null,
    category: String(body.category || '').trim() || 'عام',
    unit: String(body.unit || '').trim() || 'قطعة', price, stock, cost_price,
    min_quantity, description: String(body.description || '').trim() || null,
    active: body.active === undefined ? 1 : (Number(body.active) ? 1 : 0)
  } };
}

// @desc    list product categories
// @route   GET /api/products/categories
// @access  private
exports.listCategories = asyncHandler(async (req, res, next) => {
  return res.json({ success: true, data: await Product.findCategories() });
});

// @desc    create a product category
// @route   POST /api/products/categories
// @access  private [ admin ]
exports.createCategory = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const name = String(req.body.name || '').trim();
  try {
    const id = await Product.createCategory(name);
    return res.status(201).json({ success: true, message: 'تمت إضافة التصنيف', data: { id, name } });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'هذا التصنيف موجود بالفعل' });
    throw error;
  }
});

// @desc    rename a product category and its assigned products
// @route   PUT /api/products/categories/:id
// @access  private [ admin ]
exports.updateCategory = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const name = String(req.body.name || '').trim();
  try {
    const category = await Product.updateCategory(Number(req.params.id), name);
    return res.json({ success: true, message: 'تم تعديل التصنيف', data: category });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'اسم التصنيف مستخدم بالفعل' });
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    throw error;
  }
});

// @desc    delete a product category and move its products to the general category
// @route   DELETE /api/products/categories/:id
// @access  private [ admin ]
exports.deleteCategory = asyncHandler(async (req, res, next) => {
  try {
    const name = await Product.deleteCategory(Number(req.params.id));
    return res.json({ success: true, message: `تم حذف تصنيف ${name} ونقل أصنافه إلى عام` });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    throw error;
  }
});

// @desc    list products below the stock alert threshold
// @route   GET /api/products/low-stock
// @access  private
exports.listLowStock = asyncHandler(async (req, res, next) => {
  const alertLimit = Math.max(0, parseInt(await Setting.findValue('low_stock_alert'), 10) || 5);
  const rows = await Product.findLowStock(alertLimit);
  const data = rows.map(row => ({ ...row, stock_status: Number(row.stock) <= 0 ? 'out' : Number(row.stock) <= alertLimit ? 'low' : 'ok' }));
  return res.json({ success: true, data, meta: { low_stock_alert: alertLimit } });
});

// @desc    list products using search and category filters
// @route   GET /api/products
// @access  private
exports.list = asyncHandler(async (req, res, next) => {
  return res.json({ success: true, data: await Product.findAll({ q: req.query.q, category: req.query.category }) });
});

// @desc    list active and inactive products for administrators
// @route   GET /api/products/all
// @access  private [ admin ]
exports.listAll = asyncHandler(async (req, res, next) => {
  return res.json({ success: true, data: await Product.findAll({ onlyActive: false, orderBy: 'p.category ASC, total_sold DESC, p.name ASC' }) });
});

// @desc    list soft-deleted products
// @route   GET /api/products/deleted
// @access  private [ admin ]
exports.listDeleted = asyncHandler(async (req, res, next) => {
  const rows = await Product.findAll({ onlyActive: false, orderBy: 'p.name ASC' });
  return res.json({ success: true, data: rows.filter(row => Number(row.active) === 0) });
});

// @desc    restore a soft-deleted product
// @route   PUT /api/products/:id/restore
// @access  private [ admin ]
exports.restore = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const [result] = await Product.restore(Number(req.params.id));
  if (!result.affectedRows) return res.status(404).json({ success: false, message: 'الصنف غير موجود في المحذوفات' });
  return res.json({ success: true, message: 'تم استرجاع الصنف بنجاح' });
});

// @desc    find a product by barcode
// @route   GET /api/products/barcode/:code
// @access  private
exports.findByBarcode = asyncHandler(async (req, res, next) => {
  const product = await Product.findByBarcode(req.params.code);
  if (!product) return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
  return res.json({ success: true, data: product });
});

// @desc    create a product
// @route   POST /api/products
// @access  private [ admin ]
exports.create = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const payload = normalizeProductPayload(req.body);
  if (payload.error) return res.status(400).json({ success: false, message: payload.error });
  try {
    const id = await Product.create(payload.data);
    const product = await Product.findById(id, false);
    return res.status(201).json({ success: true, data: product, message: 'تمت إضافة المنتج بنجاح' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'الباركود مسجل مسبقًا' });
    throw error;
  }
});

// @desc    update a product
// @route   PUT /api/products/:id
// @access  private [ admin ]
exports.update = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const payload = normalizeProductPayload(req.body);
  if (payload.error) return res.status(400).json({ success: false, message: payload.error });
  const existing = await Product.findById(Number(req.params.id), false);
  if (!existing) return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
  try {
    await Product.update(Number(req.params.id), payload.data);
    return res.json({ success: true, message: 'تم تحديث المنتج' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'الباركود مسجل مسبقًا' });
    throw error;
  }
});

// @desc    show product details
// @route   GET /api/products/:id
// @access  private
exports.details = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const product = await Product.findById(Number(req.params.id));
  if (!product) return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
  return res.json({ success: true, data: product });
});

// @desc    adjust a product's stock quantity
// @route   PUT /api/products/:id/stock
// @access  private [ admin ]
exports.updateStock = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const { operation } = req.body;
  const qty = Inventory.roundQty(req.body.quantity);
  if (!['add', 'sub', 'set'].includes(operation) || qty < 0) return res.status(400).json({ success: false, message: 'بيانات العملية غير صالحة' });
  const product = await Product.findById(Number(req.params.id), false);
  if (!product) return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
  const newStock = operation === 'add' ? Inventory.roundQty(product.stock + qty) : operation === 'sub' ? Math.max(0, Inventory.roundQty(product.stock - qty)) : qty;
  await Product.setStock(Number(req.params.id), newStock);
  return res.json({ success: true, message: 'تم تعديل المخزون' });
});

// @desc    soft-delete a product
// @route   DELETE /api/products/:id
// @access  private [ admin ]
exports.remove = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const [result] = await Product.softDelete(Number(req.params.id));
  if (!result.affectedRows) return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
  return res.json({ success: true, message: 'تم حذف المنتج' });
});

// @desc    render products with categories and totals
// @route   GET /products
// @access  private
exports.renderProductsPage = asyncHandler(async (req, res, next) => {
  const [products, categories] = await Promise.all([Product.findAll(), Product.findCategories()]);
  const data = { products, categories, stats: Product.summarize(products) };
  return res.status(200).render('products', { user: req.session.user, ...data });
});
