const { body, param, query } = require('express-validator');

exports.supplierIdRules = [param('id').isInt({ min: 1 }).withMessage('معرف المورد غير صالح')];
exports.supplierQueryRules = [query('q').optional().isString().withMessage('نص البحث غير صالح')];
exports.supplierRules = [
  body('name').trim().notEmpty().withMessage('اسم المورد مطلوب'),
  body('phone').optional().isString().withMessage('رقم الهاتف غير صالح'),
  body('phone2').optional().isString().withMessage('رقم الهاتف الإضافي غير صالح'),
  body('address').optional().isString().withMessage('العنوان غير صالح'),
  body('tax_number').optional().isString().withMessage('الرقم الضريبي غير صالح'),
  body('notes').optional().isString().withMessage('الملاحظات غير صالحة')
];
