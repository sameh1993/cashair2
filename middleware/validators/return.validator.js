const { body, param, query } = require('express-validator');

exports.returnInvoiceIdRules = [param('id').isInt({ min: 1 }).withMessage('معرف الفاتورة غير صالح')];
exports.returnPinRules = [body('pin').optional().isString().withMessage('الرقم السري غير صالح')];
exports.createReturnRules = [
  body('original_invoice_id').isInt({ min: 1 }).withMessage('معرف الفاتورة الأصلية غير صالح'),
  body('items').isArray({ min: 1 }).withMessage('أضف صنفًا واحدًا على الأقل للمرتجع'),
  body('items.*.product_id').isInt({ min: 1 }).withMessage('معرف الصنف غير صالح'),
  body('items.*.quantity').isFloat({ gt: 0 }).withMessage('كمية المرتجع يجب أن تكون أكبر من صفر'),
  body('items.*.unit_price').isFloat({ min: 0 }).withMessage('سعر الصنف غير صالح'),
  body('items.*.product_name').optional().isString().withMessage('اسم الصنف غير صالح'),
  body('reason').optional().isString().withMessage('سبب المرتجع غير صالح'),
  body('pin').optional().isString().withMessage('الرقم السري غير صالح'),
  body('add_items').optional().isArray({ min: 1 }).withMessage('قائمة الأصناف المضافة غير صالحة'),
  body('add_items.*.product_id').optional().isInt({ min: 1 }).withMessage('معرف الصنف المضاف غير صالح'),
  body('add_items.*.quantity').optional().isFloat({ gt: 0 }).withMessage('كمية الصنف المضاف غير صالحة'),
  body('add_items.*.unit_price').optional().isFloat({ min: 0 }).withMessage('سعر الصنف المضاف غير صالح'),
  body('add_items.*.product_name').optional().isString().withMessage('اسم الصنف المضاف غير صالح')
];
exports.returnDateRules = [
  query('from').optional().isISO8601().withMessage('تاريخ البداية غير صالح'),
  query('to').optional().isISO8601().withMessage('تاريخ النهاية غير صالح')
];
exports.returnIdRules = [param('id').isInt({ min: 1 }).withMessage('معرف المرتجع غير صالح')];
