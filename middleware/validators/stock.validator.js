const { body, param } = require('express-validator');

exports.stockCountRules = [
  body('items').isArray({ min: 1 }).withMessage('أضف صنفًا واحدًا على الأقل للجرد'),
  body('items.*.product_id').isInt({ min: 1 }).withMessage('معرف الصنف غير صالح'),
  body('items.*.actual_quantity').isFloat({ min: 0 }).withMessage('الكمية الفعلية غير صالحة'),
  body('notes').optional().isString().withMessage('ملاحظات الجرد غير صالحة')
];
exports.purchaseRules = [
  body('items').isArray({ min: 1 }).withMessage('أضف صنفًا واحدًا على الأقل'),
  body('items.*.product_id').isInt({ min: 1 }).withMessage('معرف الصنف غير صالح'),
  body('items.*.quantity').isFloat({ gt: 0 }).withMessage('كمية الشراء يجب أن تكون أكبر من صفر'),
  body('items.*.unit_price').isFloat({ min: 0 }).withMessage('سعر الشراء غير صالح'),
  body('paid_amount').optional().isFloat({ min: 0 }).withMessage('المبلغ المدفوع غير صالح'),
  body('supplier_name').optional().isString().withMessage('اسم المورد غير صالح'),
  body('notes').optional().isString().withMessage('ملاحظات الشراء غير صالحة')
];
exports.supplierReturnRules = [
  body('items').isArray({ min: 1 }).withMessage('أضف صنفًا واحدًا على الأقل للمرتجع'),
  body('items.*.product_id').isInt({ min: 1 }).withMessage('معرف الصنف غير صالح'),
  body('items.*.quantity').isFloat({ gt: 0 }).withMessage('كمية المرتجع يجب أن تكون أكبر من صفر'),
  body('items.*.unit_price').optional().isFloat({ min: 0 }).withMessage('سعر الصنف غير صالح'),
  body('supplier_name').optional().isString().withMessage('اسم المورد غير صالح'),
  body('notes').optional().isString().withMessage('ملاحظات المرتجع غير صالحة')
];
exports.stockMovementRules = [param('productId').isInt({ min: 1 }).withMessage('معرف المنتج غير صالح')];
