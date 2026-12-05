const { body, param, query } = require('express-validator');

exports.productIdRules = [param('id').isInt({ min: 1 }).withMessage('معرف المنتج غير صالح')];
exports.categoryRules = [
  body('name').trim().notEmpty().withMessage('اسم التصنيف مطلوب')
    .isLength({ max: 100 }).withMessage('اسم التصنيف يجب ألا يزيد عن 100 حرف')
];
exports.barcodeRules = [param('code').trim().notEmpty().withMessage('الباركود مطلوب')];
exports.productQueryRules = [
  query('q').optional().isString().withMessage('نص البحث غير صالح'),
  query('category').optional().isString().withMessage('تصنيف المنتج غير صالح')
];

exports.productRules = [
  body('name').trim().notEmpty().withMessage('اسم المنتج مطلوب'),
  body('price').isFloat({ min: 0 }).withMessage('السعر يجب أن يكون صفرًا أو أكثر'),
  body('stock').optional().isFloat({ min: 0 }).withMessage('المخزون يجب أن يكون صفرًا أو أكثر'),
  body('quantity').optional().isFloat({ min: 0 }).withMessage('الكمية يجب أن تكون صفرًا أو أكثر'),
  body('cost_price').optional().isFloat({ min: 0 }).withMessage('سعر التكلفة يجب أن يكون صفرًا أو أكثر'),
  body('min_quantity').optional().isFloat({ min: 0 }).withMessage('حد التنبيه يجب أن يكون صفرًا أو أكثر'),
  body('active').optional().isIn([0, 1, '0', '1']).withMessage('حالة الصنف غير صالحة')
];

exports.stockAdjustmentRules = [
  body('operation').isIn(['add', 'sub', 'set']).withMessage('نوع تعديل المخزون غير صالح'),
  body('quantity').isFloat({ min: 0 }).withMessage('الكمية يجب أن تكون صفرًا أو أكثر')
];
