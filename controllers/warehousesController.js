const asyncHandler = require('express-async-handler');
const { validationResult } = require('express-validator');
const Warehouse = require('../models/Warehouse');

function sendValidationError(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({ success: false, message: errors.array()[0].msg });
  return true;
}

// @desc    list active warehouses
// @route   GET /api/warehouses
// @access  private
exports.list = asyncHandler(async (req, res, next) => {
  const rows = await Warehouse.findAll();
  return res.status(200).json({ success: true, data: rows, warehouses: rows });
});

// @desc    display warehouse details
// @route   GET /api/warehouses/:id
// @access  private
exports.details = asyncHandler(async (req, res, next) => {
  if (sendValidationError(req, res)) return;
  const warehouse = await Warehouse.findById(Number(req.params.id));
  if (!warehouse) return res.status(404).json({ success: false, message: 'المخزن غير موجود' });
  return res.status(200).json({ success: true, data: warehouse, warehouse });
});
