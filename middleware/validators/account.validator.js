const { body, param, query } = require('express-validator');

exports.accountTypeQueryRules = [query('type').optional().isIn(['customer', 'supplier']).withMessage('نوع الحساب غير صالح')];
exports.accountPaymentPathRules = [
  param('type').isIn(['customer', 'supplier']).withMessage('نوع الحساب غير صالح'),
  param('id').isInt({ min: 1 }).withMessage('معرف الحساب غير صالح')
];
exports.accountPaymentRules = [
  body('party_type').isIn(['customer', 'supplier']).withMessage('نوع الحساب غير صالح'),
  body('party_id').isInt({ min: 1 }).withMessage('معرف الحساب غير صالح'),
  body('amount').isFloat({ gt: 0 }).withMessage('مبلغ السداد يجب أن يكون أكبر من صفر'),
  body('payment_method').optional().isIn(['cash', 'card', 'other']).withMessage('طريقة الدفع غير صالحة'),
  body('notes').optional().isString().withMessage('ملاحظات السداد غير صالحة')
];
