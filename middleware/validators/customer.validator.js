const { body, param, query } = require('express-validator');

exports.customerIdRules = [param('id').isInt({ min: 1 }).withMessage('معرف العميل غير صالح')];
exports.customerTypeQueryRules = [
  query('type').optional().isIn(['cash', 'credit']).withMessage('نوع العميل غير صالح'),
  query('q').optional().isString().withMessage('نص البحث غير صالح')
];
exports.customerRules = [
  body('name').trim().notEmpty().withMessage('اسم العميل مطلوب'),
  body('phone').optional().isString().withMessage('رقم الهاتف غير صالح'),
  body('address').optional().isString().withMessage('العنوان غير صالح'),
  body('customer_type').optional().isIn(['cash', 'credit']).withMessage('نوع العميل غير صالح'),
  body('notes').optional().isString().withMessage('الملاحظات غير صالحة')
];
