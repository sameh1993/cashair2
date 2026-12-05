const asyncHandler = require('express-async-handler');
const Supplier = require('../models/Supplier');
const {validationResult}=require('express-validator');
function validationFailed(req,res){const errors=validationResult(req);if(errors.isEmpty())return false;res.status(400).json({success:false,message:errors.array()[0].msg});return true;}
// @desc    list suppliers
// @route   GET /api/suppliers
// @access  private
exports.list = asyncHandler(async (req, res, next) => res.status(200).json({ success: true, data: await Supplier.findAll(req.query.q) }));

// @desc    show supplier details
// @route   GET /api/suppliers/:id
// @access  private
exports.details = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) return res.status(404).json({ success: false, message: 'المورد غير موجود' });
  return res.status(200).json({ success: true, data: supplier });
});

// @desc    create a supplier
// @route   POST /api/suppliers
// @access  private
exports.create = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const id = await Supplier.create({ ...req.body, name: req.body.name.trim() });
  return res.status(201).json({ success: true, id, message: 'تم إضافة المورد' });
});

// @desc    update a supplier
// @route   PUT /api/suppliers/:id
// @access  private
exports.update = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  await Supplier.update(req.params.id, { ...req.body, name: req.body.name.trim() });
  return res.status(200).json({ success: true, message: 'تم التحديث' });
});

// @desc    delete a supplier
// @route   DELETE /api/suppliers/:id
// @access  private
exports.remove = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  await Supplier.delete(req.params.id);
  return res.status(200).json({ success: true, message: 'تم الحذف' });
});

// @desc    render the supplier list and totals
// @route   GET /suppliers
// @access  private
exports.renderSuppliersPage = asyncHandler(async (req, res, next) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const suppliers = await Supplier.findAll(q);
  const stats = {
    total: suppliers.length,
    active: suppliers.filter(supplier => Number(supplier.active) !== 0).length,
    purchases: suppliers.reduce((sum, supplier) => sum + Number(supplier.purchased || 0), 0),
    dues: suppliers.reduce((sum, supplier) => sum + Number(supplier.balance || 0), 0)
  };
  return res.status(200).render('suppliers', { user: req.session.user, suppliers, stats, filters: { q } });
});
