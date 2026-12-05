const { body, param, query } = require('express-validator');

exports.reportDateRules = [
  query('from').optional().isISO8601().withMessage('تاريخ البداية غير صالح'),
  query('to').optional().isISO8601().withMessage('تاريخ النهاية غير صالح')
];
exports.productReportRules = [
  ...exports.reportDateRules,
  query('limit').optional().isInt({ min: 1, max: 1000 }).withMessage('عدد الأصناف يجب أن يكون بين 1 و1000')
];
exports.expenseRules = [
  body('category').trim().notEmpty().withMessage('تصنيف المصروف مطلوب'),
  body('amount').isFloat({ gt: 0 }).withMessage('مبلغ المصروف يجب أن يكون أكبر من صفر'),
  body('expense_date').isISO8601().withMessage('تاريخ المصروف غير صالح'),
  body('description').optional().isString().withMessage('وصف المصروف غير صالح')
];
exports.expenseIdRules = [param('id').isInt({ min: 1 }).withMessage('معرف المصروف غير صالح')];
