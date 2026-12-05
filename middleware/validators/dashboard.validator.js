const { body } = require('express-validator');

exports.drawerRules = [
  body('opening_balance').optional().isFloat({ min: 0 }).withMessage('الرصيد الافتتاحي غير صالح'),
  body('cash_in').optional().isFloat({ min: 0 }).withMessage('مبلغ الإيداع غير صالح'),
  body('cash_out').optional().isFloat({ min: 0 }).withMessage('مبلغ السحب غير صالح'),
  body('notes').optional().isString().withMessage('ملاحظات حركة الدرج غير صالحة')
];
