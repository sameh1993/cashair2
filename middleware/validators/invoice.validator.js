const { body, param, query } = require('express-validator');

exports.invoiceIdRules = [param('id').isInt({ min: 1 }).withMessage('معرف الفاتورة غير صالح')];

exports.invoiceItemsRules = [
  body('items').isArray({ min: 1 }).withMessage('أضف صنفًا واحدًا على الأقل إلى الفاتورة'),
  body('items.*.product_name').trim().notEmpty().withMessage('اسم المنتج مطلوب لكل بند'),
  body('items.*.quantity').isFloat({ gt: 0 }).withMessage('كمية المنتج يجب أن تكون أكبر من صفر'),
  body('items.*.unit_price').isFloat({ min: 0 }).withMessage('سعر المنتج غير صالح'),
  body('items.*.product_id').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('معرف المنتج غير صالح'),
  body('discount').optional().isFloat({ min: 0 }).withMessage('الخصم غير صالح'),
  body('payment_method').optional().isIn(['cash', 'card', 'other']).withMessage('طريقة الدفع غير صالحة'),
  body('paid_amount').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('المبلغ المدفوع غير صالح'),
  body('customer_id').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('معرف العميل غير صالح')
];

exports.invoiceListRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('رقم الصفحة غير صالح'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('عدد الفواتير في الصفحة يجب أن يكون بين 1 و100'),
  query('from').optional().isISO8601().withMessage('تاريخ البداية غير صالح'),
  query('to').optional().isISO8601().withMessage('تاريخ النهاية غير صالح'),
  query('search').optional().isString().withMessage('نص البحث غير صالح')
];
